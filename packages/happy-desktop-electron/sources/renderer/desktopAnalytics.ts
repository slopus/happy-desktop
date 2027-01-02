import type { CloudNetworkEvent } from "happy-desktop-state";
import {
    ANALYTICS_CHAT_ANSWERS,
    ANALYTICS_CORE_SCREENS,
    ANALYTICS_EFFORTS,
    ANALYTICS_GETTING_IN_STEPS,
    ANALYTICS_INSTALL_ID_PATTERN,
    ANALYTICS_LOCAL_SETUP_STEPS,
    ANALYTICS_ONBOARDING_GATES,
    ANALYTICS_SIGN_IN_LOSS_CODES,
    analyticsPlaceTracked,
    analyticsAccountProperties,
    analyticsClientCreate,
    analyticsErrorCodeOfStatus,
    analyticsErrorThrottleCreate,
    analyticsFailureKind,
    analyticsProviderErrorCode,
    analyticsFlavor,
    analyticsDuration,
    analyticsHostLoopback,
    analyticsModelFamily,
    analyticsOutageTrackerCreate,
    analyticsSeenCreate,
    analyticsOsVersion,
    analyticsProviderKind,
    analyticsVersion,
    type AnalyticsAccount,
    type AnalyticsArtifactType,
    type AnalyticsChatStep,
    type AnalyticsAssistantStatus,
    type AnalyticsClient,
    type AnalyticsConfigAction,
    type AnalyticsConfigChange,
    type AnalyticsConfigErrorCode,
    type AnalyticsConfigScreen,
    type AnalyticsControl,
    type AnalyticsLeaving,
    type AnalyticsPlace,
    type AnalyticsProviderKind,
    type AnalyticsStep,
    type AnalyticsCommonProperties,
    type AnalyticsCreateErrorCode,
    type AnalyticsErrorArea,
    type AnalyticsErrorCode,
    type AnalyticsEventName,
    type AnalyticsEvents,
    type AnalyticsFailureAction,
    type AnalyticsGettingInStep,
    type AnalyticsJoinErrorCode,
    type AnalyticsMobilePairingMethod,
    type AnalyticsMobilePairingSurface,
    type AnalyticsModelProperties,
    type AnalyticsOnboardingGate,
    type AnalyticsOutcome,
    type AnalyticsScreen,
    type AnalyticsSignInErrorCode,
    type AnalyticsSignInSurface,
    type AnalyticsWay,
    type AnalyticsSeen,
    type AnalyticsSetupDownloadFailure,
    type AnalyticsSetupErrorCode,
    type AnalyticsTransferPercentBucket,
    type AnalyticsTrackOptions,
} from "happy-desktop-analytics";
import {
    entryKey,
    HappyAgentApiError,
    HappyCloudRequestRefusal,
    UserError,
    HappyAgentPluginNextStepError,
    HappyAgentPluginSignInRequiredError,
    happyAgentOnboardingCovers,
    happyAgentOnboardingGateStance,
    usageAnalyticsStoreCreate,
    type HappyAgentArtifactType,
    type HappyAgentBotSubtask,
    type ConversationEntry,
    type ConversationFailure,
    type HappyAgentActionResult,
    type HappyAgentCloudProviderAddFlow,
    type HappyAgentCloudProvidersSnapshot,
    type HappyAgentCloudProvidersStore,
    type HappyAgentCloudStore,
    type HappyAgentClusterSecretsStore,
    type HappyAgentComputeStore,
    type HappyAgentOnboardingSettingsStore,
    type HappyAgentPaymentsSnapshot,
    type HappyAgentPaymentsStore,
    type HappyAgentPluginsStore,
    type HappyAgentPoliciesStore,
    type HappyAgentProfileStore,
    type HappyAgentProviderSignInSnapshot,
    type HappyAgentProviderSignInStore,
    type HappyAgentProvidersSnapshot,
    type HappyAgentProvidersStore,
    type HappyAgentRepositoriesStore,
    type HappyAgentSecretsStore,
    type HappyAgentSurfaceSettingsStore,
    type HappyAgentTaskSettingsStore,
    type HappyAgentTunnelsStore,
    type HappyAgentVoiceSettingsStore,
    type HappyCloudTeamsStore,
    type AppearanceStore,
    type DesktopNotificationsStore,
    type ExperimentsStore,
    type GptLiveStore,
    type HappyAgentAttentionStore,
    type HappyAgentOnboardingComputerStore,
    type HappyAgentSettingsStore,
    type HappyCloudInviteStore,
    type ProjectsVisibilityStore,
    type HappyAgentActivity,
    type HappyAgentActivityModel,
    type HappyAgentIntegrationSnapshot,
    type HappyAgentIntegrationStore,
    type HappyAgentMobileConnectorSnapshot,
    type HappyAgentMobileConnectorStore,
    type HappyAgentMembersStore,
    type HappyAgentMembersSnapshot,
    type HappyAgentModelStore,
    type HappyAgentOnboardingFlow,
    type HappyAgentOnboardingGate,
    type HappyAgentOnboardingGateKind,
    type HappyAgentOnboardingLanding,
    type HappyAgentOnboardingSnapshot,
    type HappyAgentOnboardingStore,
    type HappyAgentPhonePairingStore,
    type HappyAgentTraceViewer,
    type HappyAgentWorkspaceSnapshot,
    type HappyAgentWorkspaceStore,
    type HappyCloudInviteSnapshot,
    type HappyAgentInferenceDiscoveryStore,
    type HappyAgentThisComputerStore,
    type HappyCloudOnboardingChatActivity,
    type HappyCloudOnboardingChatAnswerHow,
    type HappyCloudOnboardingChatFault,
    type HappyCloudOnboardingChatStore,
    type HappyDesktopMobileStep,
    type HappyMobileOnboardingSnapshot,
    type HappyMobileOnboardingStore,
    type MobilePairingMethodOutput,
    type MobilePairingMethodStore,
    type UsageAnalyticsPersistence,
    type UsageAnalyticsStore,
    type WelcomeStore,
} from "happy-desktop-state";
import {
    localOnboardingStage,
    type SetupActivity,
    type SetupOption,
    type LocalOnboardingAssistant,
    type LocalOnboardingView,
    type OnboardingStage,
} from "happy-desktop-ui";
import {
    localOnboardingView,
    type LocalOnboardingStore,
    type LocalOnboardingViewSnapshot,
} from "./localOnboardingStore";
import {
    LOCAL_HAPPY_AGENT_ID,
    type HappyAgentDirectoryEntry,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";
import type {
    HappyDesktopBridge,
    DesktopSignInLoss,
    DesktopSignInLosses,
    DesktopSystem,
} from "../shared/desktopContract";
import type { AppHappyAgentUpdateStore, HappyAgentRoute } from "happy-desktop-app";
import type { CloudConnectSignInMethod } from "happy-desktop-ui";
import type { DesktopCloudConnectView as CloudConnectView } from "./desktopCloudConnectStore";
import type {
    DesktopCloudConnectReport,
    DesktopCloudConnectStore,
    DesktopCloudConnectSurface,
} from "./desktopCloudConnectStore";
import type { DesktopWaysStore } from "./desktopWaysStore";
import { desktopCloudOnboardingChatCompleted } from "./desktopCloudOnboardingChatCompleted";
import type {
    DesktopCloudInviteJoinFailure,
    DesktopCloudInviteReport,
} from "./desktopCloudInviteStore";
import type { DesktopCloudWaitlistReport } from "./desktopCloudWaitlistStore";
import type { DesktopAgentBrokenStore } from "./desktopAgentBroken";
import { desktopFlagsCreate, type DesktopFlags } from "./desktopFlags";
import { desktopOs } from "./desktopOs";
import { localWebBuild } from "./localWebBuild";

declare const __HAPPY_RENDERER_VERSION__: string;
declare const __HAPPY_POSTHOG_API_KEY__: string | null;
declare const __HAPPY_POSTHOG_HOST__: string | null;

const INSTALL_ID_KEY = "happy.analytics.install-id.v1";
const USAGE_ANALYTICS_KEY = "happy.usage-analytics.v1";
/**
 * What earlier builds kept and nothing reads any more, deleted as the window
 * opens: the install id is the only analytics value kept on disk.
 */
const OBSOLETE_KEYS = [
    "happy.analytics.launch-count.v1",
    "happy.analytics.error-shown.v1",
    "happy.analytics.failures-seen.v1",
] as const;
/** How long `app_opened` waits for the Happy Agent's version and instance before going without them. */
const APP_OPENED_VERSION_WAIT_MS = 10_000;

export interface DesktopAnalytics {
    /** The Settings switch, shared with the settings screen. */
    readonly preference: UsageAnalyticsStore;
    readonly setup?: SetupActivity;
    /** PostHog's feature flags for this installation; all off while analytics is. */
    readonly flags: DesktopFlags;
    /**
     * Reports this renderer start once, as soon as the active Happy Agent's
     * version is known or after a short wait without it.
     */
    appOpened(): void;
    /** What one Happy Agent's workspace reported doing. */
    activity(happyAgentId: string, activity: HappyAgentActivity): void;
    cloudNetworkEvent(happyAgentId: string, event: CloudNetworkEvent): void;
    /**
     * Wraps first-run setup so its steps are observed exactly while the setup
     * screen itself is subscribed. Observing on its own would subscribe the
     * store, and subscribing it is what starts setup's machine work.
     */
    onboardingObserve(store: LocalOnboardingStore, welcome: WelcomeStore): LocalOnboardingStore;
    /** Observes one Happy Agent's phone pairing pages, reported on that Happy Agent. */
    mobilePairingObserve(
        happyAgentId: string,
        methods: MobilePairingMethods,
    ): HappyAgentMobilePairingObserve;
    /** The person picked a pairing method. */
    mobilePairingMethodSelected(output: MobilePairingMethodOutput): void;
    /**
     * Wraps the full-window recovery screen's store so its showing and its
     * Restart count toward the outage they belong to, exactly while it is shown.
     */
    agentBrokenObserve(store: DesktopAgentBrokenStore): DesktopAgentBrokenStore;
    /** Wraps the Happy Agent update card's store so a failed update it shows is counted. */
    agentUpdateObserve(store: AppHappyAgentUpdateStore): AppHappyAgentUpdateStore;
    /** Observes one Happy Cloud server's setup and Members invites, reported on that server. */
    cloudObserve(happyAgentId: string): HappyAgentCloudObserve;
    /** What the Happy Cloud screen did: signing in, creating, and joining servers. */
    cloudConnectReport(report: DesktopCloudConnectReport): void;
    /** What an invitation's flow did: the account's sign-in, and the server it added. */
    cloudInviteReport(report: DesktopCloudInviteReport): void;
    /**
     * What the sidebar's news of a server let off Happy Cloud's waitlist did,
     * reported on that server; no handle or name is sent.
     */
    cloudWaitlistReport(report: DesktopCloudWaitlistReport): void;
    /** A remote's sign-in again ended; only a team server's is reported. */
    signInEnded(
        happyAgentId: string,
        result: { readonly ok: true } | { readonly ok: false; readonly code: string | undefined },
    ): void;
    /**
     * Reports the sign-ins the shell lost without the person asking, from now
     * until `dispose`. An older shell has no such source.
     */
    signInLossesFollow(source: DesktopSignInLosses | undefined): void;
    /**
     * The person continued from a welcome with one of its ways: `start` the
     * window's own, `add` the sidebar's "+" over the app.
     */
    wayChosen(way: AnalyticsWay, from: "start" | "add"): void;
    /**
     * The person asked the rail for another account; call it before activating
     * it. The switch is said once that account is the one on screen.
     */
    accountSelected(happyAgentId: string): void;
    /** Follows which screen is on top, from now until `dispose`. */
    screensFollow(source: DesktopScreensSource): void;
    /** Wraps a connection's Settings and configuration stores so their use is told. */
    readonly configObserve: HappyAgentConfigObserve;
    /** Wraps one of the window's own preferences so what Settings changes on it is told. */
    windowObserve<K extends keyof DesktopWindowStores>(
        kind: K,
        store: DesktopWindowStores[K],
    ): DesktopWindowStores[K];
    /** Wraps Happy Cloud's screens so their controls, and leaving them, are told. */
    cloudConnectObserve(store: DesktopCloudConnectStore): DesktopCloudConnectStore;
    /** Wraps the "+"'s ways over the app so closing them is told. */
    waysObserve(store: DesktopWaysStore): DesktopWaysStore;
    /** Wraps an invitation's screen so its controls, and leaving it, are told. */
    inviteObserve(store: HappyCloudInviteStore): HappyCloudInviteStore;
    /** Stops following the directory and the window's closing. */
    dispose(): void;
}

/**
 * Observes a Happy Cloud server's setup and Members invites, and learns who
 * the reader is there. Each wrapper hands back a store that behaves exactly as
 * the one it is given.
 */
export interface HappyAgentCloudObserve {
    /** The server's setup flow, observed while anything is subscribed to it. */
    onboarding(store: HappyAgentOnboardingStore): HappyAgentOnboardingStore;
    /**
     * The server answered a completion with 200, with the conversation it
     * named, and whether it finished the reader's onboarding.
     */
    onboardingCompleted(completion: {
        readonly landing?: HappyAgentOnboardingLanding;
        readonly first: boolean;
    }): void;
    /** What happened in the server's onboarding chat, on its own API. */
    onboardingChatActivity(activity: HappyCloudOnboardingChatActivity): void;
    /** Settings › Members, whose invites are counted as the server makes them. */
    members(store: HappyAgentMembersStore): HappyAgentMembersStore;
    /** How to read who the reader is on the server; asked only while analytics is on. */
    viewerSource(read: () => Promise<HappyAgentCloudViewer>): void;
}

/**
 * The reader on a Happy Cloud server: their user, once they saved a profile,
 * and whether they own it, when the server said so with a boolean.
 */
export interface HappyAgentCloudViewer {
    readonly userId?: string;
    readonly owner?: boolean;
}

/** How the router's history moved, as it tells its subscribers. */
export interface DesktopHistoryChange {
    readonly action: { readonly type: string; readonly index?: number };
}

/** What decides the screen on top of the window. */
export interface DesktopScreensSource {
    /** The router on screen: the active account's. */
    readonly history: () => {
        readonly location: { readonly pathname: string };
        /** Each change says how it moved: a step back is `GO` by a negative index, or `BACK`. */
        subscribe(listener: (change: DesktopHistoryChange) => void): () => void;
    };
    /** Parses a path into the place it names. */
    readonly routeOf: (pathname: string) => HappyAgentRoute | undefined;
    /**
     * The Happy Cloud screen; open over the app from the rail's "+", it is
     * `account_add`. Its steps are the way in, said with whose sign-in it is.
     */
    readonly cloudConnect?: {
        get(): CloudConnectView | undefined;
        chat: DesktopCloudConnectStore["chat"];
        chatConnectFault: DesktopCloudConnectStore["chatConnectFault"];
        subscribe(listener: () => void): () => void;
        surface(): DesktopCloudConnectSurface;
    };
    /** The sidebar's "+": the welcome's ways over the app. */
    readonly ways?: {
        get(): { readonly open: boolean };
        subscribe(listener: () => void): () => void;
    };
    /** An invitation, over everything else while one is on show. */
    readonly invite?: {
        get(): HappyCloudInviteSnapshot | undefined;
        subscribe(listener: () => void): () => void;
    };
    /** This computer's setup holds the account on screen, with nothing over it. */
    readonly localSetupShown: () => boolean;
    /**
     * The window's own welcome holds it: at first launch, or with nothing
     * left to work in. `covered` tells when it changes.
     */
    readonly welcomeShown: () => boolean;
    /** Something that is no screen of the catalog's covers the window: the welcome or local setup. */
    readonly covered: () => boolean;
    /** Tells when `covered` may have changed. */
    readonly coveredSubscribe: (listener: () => void) => () => void;
}

/** What one key holds: undefined when nothing is stored. Throws when storage cannot be read. */
function storageRead(key: string): string | undefined {
    return localStorage.getItem(key) ?? undefined;
}

/** Analytics-only state: a window the host refuses storage still works while it is open. */
function storageWrite(key: string, value: string): void {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Kept in memory instead.
    }
}

function storageRemove(key: string): void {
    try {
        localStorage.removeItem(key);
    } catch {
        // Nothing the window can do; it is not read while analytics is off.
    }
}

/**
 * A random identity for this installation, kept by this window's storage:
 * the stored one when it is a lowercase UUID, or a new one when there is
 * none, it is anything else, or `renew` asks for it.
 */
function installId(renew: boolean): string {
    try {
        const stored = renew ? undefined : storageRead(INSTALL_ID_KEY);
        if (stored !== undefined && ANALYTICS_INSTALL_ID_PATTERN.test(stored)) return stored;
    } catch {
        // Unreadable storage gets an id for this window only.
    }
    const created = crypto.randomUUID();
    storageWrite(INSTALL_ID_KEY, created);
    return created;
}

/** Deletes the stored install ID; true only once storage is read back without it. */
function installIdDelete(): boolean {
    try {
        localStorage.removeItem(INSTALL_ID_KEY);
        return storageRead(INSTALL_ID_KEY) === undefined;
    } catch {
        return false;
    }
}

/** On screen and holding the keyboard; a window with no document is neither. */
function windowFocused(): boolean {
    return (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        document.hasFocus()
    );
}

function windowVisible(): boolean {
    return typeof document !== "undefined" && document.visibilityState === "visible";
}

const FAILURE_ACTIONS = {
    retry: "retry",
    switch: "switch_model",
    newChat: "new_chat",
    assistance: "ask_chief",
} as const satisfies Record<string, AnalyticsFailureAction>;

/**
 * The Settings switch's storage. Nothing stored and something that cannot be
 * read are told apart, since only the first means on; a refused write throws
 * so Settings can say the choice was not kept.
 */
function usageAnalyticsPersistence(): UsageAnalyticsPersistence {
    return {
        read() {
            let value: string | undefined;
            try {
                value = storageRead(USAGE_ANALYTICS_KEY);
            } catch {
                return { kind: "unreadable" };
            }
            if (value === undefined) return { kind: "absent" };
            try {
                return { kind: "stored", value: JSON.parse(value) as unknown };
            } catch {
                return { kind: "unreadable" };
            }
        },
        write(document) {
            localStorage.setItem(USAGE_ANALYTICS_KEY, JSON.stringify(document));
        },
    };
}

function outcomeOf(result: HappyAgentActionResult): AnalyticsOutcome {
    return result.ok ? { result: "ok" } : { result: "failed", error_code: result.failure };
}

function stepOf(stage: OnboardingStage): "setup" | "sandbox" | "subscriptions" | "get_app" {
    switch (stage) {
        case "setup":
        case "sandbox":
        case "subscriptions":
            return stage;
        case "get-app":
            return "get_app";
    }
}

/**
 * The step on the way in that a Happy Cloud screen is: null for one that is
 * none (the browser's sign-in, a failure), undefined while the servers load,
 * when whatever was on top stays.
 */
function cloudStepOf(view: CloudConnectView): AnalyticsGettingInStep | null | undefined {
    switch (view.kind) {
        case "accounts":
            return null;
        case "welcome":
            return "sign_in";
        case "email":
            return "email";
        case "emailCode":
            return "email_code";
        case "servers":
            return view.servers.status === "loading" ? undefined : "servers";
        case "create":
            return view.waitlist?.joined ? "waitlist" : "create_server";
        // The onboarding chat makes the server, in the name form's place.
        case "chat":
            return "interview";
        case "deviceCode":
        case "deviceClaimed":
        case "deviceSigningIn":
        case "deviceEnded":
        case "signingIn":
        case "connecting":
        case "banned":
        case "failed":
            return null;
    }
}

function assistantStatus(
    authentication: LocalOnboardingAssistant["authentication"],
): AnalyticsAssistantStatus | undefined {
    switch (authentication) {
        case "valid":
            return "signed_in";
        case "invalid":
            return "not_signed_in";
        case "unavailable":
            return "not_installed";
        case "error":
            return "check_failed";
        case "checking":
            return undefined;
    }
}

/**
 * Which step of Setup is failing right now, read from what each step reports:
 * the stage the shell says setup is at, the download controller's error for
 * the work it is doing, and which of this window's own requests failed. Never
 * the message any of them gave.
 */
export function setupFailureOf(
    snapshot: LocalOnboardingViewSnapshot,
    /** The local Happy Agent answered with a protocol this window cannot use. */
    protocolMismatch = false,
): AnalyticsSetupErrorCode | undefined {
    const failure = snapshot.failure?.cause;
    if (failure === "stateRead") return "state_unreadable";
    switch (snapshot.onboarding?.stage) {
        case "nodeMissing":
            return "node_missing";
        case "connectFailed": {
            // An older shell sends no code, and its failure stays a failed connection.
            const runtime = snapshot.runtime;
            return runtime?.phase === "error" && runtime.code === "start_timeout"
                ? "start_timeout"
                : "connect_failed";
        }
        case "daemonDownload":
        case "daemonStarting": {
            if (
                snapshot.daemon?.error !== undefined &&
                snapshot.daemon.errorCode === "start_timeout"
            )
                return "start_timeout";
            if (failure === "download") return "download_failed";
            if (failure === "start") return "start_failed";
            // The controller's error belongs to the work it is doing: fetching
            // until a verified release is ready here, starting it after.
            if (!snapshot.daemon?.error) return undefined;
            return snapshot.daemon.readyVersion === undefined ? "download_failed" : "start_failed";
        }
        default:
            return protocolMismatch ? "version_mismatch" : undefined;
    }
}

/**
 * Where the download behind a `download_failed` stopped, from the code the
 * shell gave its error. Absent when the shell gave none, as older shells do.
 */
export function setupDownloadFailureOf(
    snapshot: LocalOnboardingViewSnapshot,
): AnalyticsSetupDownloadFailure | undefined {
    const daemon = snapshot.daemon;
    if (
        daemon?.error === undefined ||
        daemon.errorCode === undefined ||
        daemon.errorCode === "start_timeout" ||
        daemon.errorCode === "data_newer"
    )
        return undefined;
    const progress = daemon.downloadFailure;
    return {
        error_detail: daemon.errorCode,
        attempt_count: progress?.attempts ?? 0,
        transfer_percent_bucket: transferPercentBucket(
            progress?.receivedBytes ?? 0,
            progress?.totalBytes ?? 0,
        ),
    };
}

function transferPercentBucket(
    receivedBytes: number,
    totalBytes: number,
): AnalyticsTransferPercentBucket {
    if (receivedBytes <= 0 || totalBytes <= 0) return "none";
    if (receivedBytes >= totalBytes) return "complete";
    return receivedBytes * 2 < totalBytes ? "under_half" : "over_half";
}

/** The Setup step as the step bar draws it, and not a finished Setup being looked at again. */
function setupLive(snapshot: LocalOnboardingViewSnapshot, view: LocalOnboardingView): boolean {
    return (
        localOnboardingStage(view) === "setup" &&
        view.kind !== "agent-ready" &&
        snapshot.onboarding?.reachedStage === undefined
    );
}

/** The pairing events, each carrying only methods and pages: never a code, address, emoji, or name. */
type MobilePairingEventName =
    | "mobile_pairing_options_shown"
    | "mobile_pairing_option_selected"
    | "mobile_pairing_completed"
    | "mobile_pairing_failed"
    | "mobile_pairing_cancelled";

/** The method a pairing page shows. */
export type MobilePairingMethods = Pick<MobilePairingMethodStore, "get" | "subscribe">;

export type MobilePairingReport = <E extends MobilePairingEventName>(
    event: E,
    properties: AnalyticsEvents[E],
) => void;

/**
 * Wraps one Happy Agent's phone pairing stores so their pairings are observed
 * exactly while a pairing page is subscribed to them. Observing on its own
 * would subscribe them, and subscribing is what starts their pairing work.
 */
export interface HappyAgentMobilePairingObserve {
    /** The direct connector, shared by onboarding and Settings. */
    connector(store: HappyAgentMobileConnectorStore): HappyAgentMobileConnectorStore;
    /** First-run onboarding's relay pairing. */
    onboarding(store: HappyMobileOnboardingStore): HappyMobileOnboardingStore;
    /** Settings → Mobile Access's relay pairing. */
    integration(store: HappyAgentIntegrationStore): HappyAgentIntegrationStore;
}

/** What a pairing page shows: whether its methods are on screen, and how far its relay code got. */
interface RelayPage {
    readonly shown: boolean;
    readonly phase: "idle" | "waiting" | "completed" | "failed";
}

const RELAY_CLOSED: RelayPage = { shown: false, phase: "idle" };

function relayPageOfStep(step: HappyDesktopMobileStep): RelayPage {
    switch (step.kind) {
        // The link step shows the direct code; the desktop starts no relay code.
        case "link":
            return { shown: true, phase: "idle" };
        case "connected":
            return { shown: false, phase: "completed" };
    }
}

/** Onboarding's mobile step, local and guided or remote and in place. */
function relayPageOfOnboarding(snapshot: HappyMobileOnboardingSnapshot): RelayPage {
    switch (snapshot.status) {
        case "desktop":
            return relayPageOfStep(snapshot.step);
        case "pairing":
            return { shown: true, phase: "idle" };
        case "configured":
            return { shown: false, phase: "completed" };
        default:
            return RELAY_CLOSED;
    }
}

/** Mobile Access: the local desktop's guided setup; a remote Happy Agent pairs in the connector's dialog. */
function relayPageOfIntegration(snapshot: HappyAgentIntegrationSnapshot): RelayPage {
    return snapshot.setup ? relayPageOfStep(snapshot.setup) : RELAY_CLOSED;
}

/**
 * One pairing page's relay: reports the page showing its choice, and how a
 * relay code shown on it ended. A code kept behind Direct is not the person's
 * attempt, so it neither fails nor completes for them; choosing Direct while
 * one is on screen leaves it.
 */
function relayFollow(
    surface: AnalyticsMobilePairingSurface,
    method: () => AnalyticsMobilePairingMethod,
    report: MobilePairingReport,
): (page: RelayPage) => void {
    let current = RELAY_CLOSED;
    /** A relay code was on screen since the page showed or the last outcome. */
    let attempted = false;
    let failureQueued = false;
    return (page) => {
        const previous = current;
        current = page;
        if (page.shown && !previous.shown) {
            attempted = false;
            report("mobile_pairing_options_shown", {
                options: "relay_direct",
                default_method: method(),
                surface,
            });
        }
        if (!previous.shown && !page.shown) return;
        if (method() !== "relay") {
            if (attempted) report("mobile_pairing_cancelled", { method: "relay" });
            attempted = false;
            return;
        }
        if (page.phase === "waiting") attempted = true;
        if (page.phase === "completed" && previous.phase !== "completed") {
            if (attempted) report("mobile_pairing_completed", { method: "relay" });
            attempted = false;
            return;
        }
        if (page.phase === "failed" && previous.phase !== "failed") {
            // A store passes through a failure on its way to a new code, as an
            // unused code expires or a page opens on a stopped integration;
            // only a failure still standing once that call is done is one.
            if (!failureQueued) {
                failureQueued = true;
                queueMicrotask(() => {
                    failureQueued = false;
                    if (!current.shown || current.phase !== "failed" || method() !== "relay")
                        return;
                    // A relay pairing says only that it stopped, never why.
                    report("mobile_pairing_failed", { method: "relay", error_code: "unknown" });
                    attempted = false;
                });
            }
            return;
        }
        if (!page.shown && attempted) {
            report("mobile_pairing_cancelled", { method: "relay" });
            attempted = false;
        }
    };
}

/**
 * The direct connector: how each pairing seen in progress on an open page
 * ended, and an open page that could not get a code at all. One that expires
 * before a phone connects is replaced by a new code, not ended.
 */
function directFollow(
    report: MobilePairingReport,
): (snapshot: HappyAgentMobileConnectorSnapshot) => void {
    const inProgress = new Set<string>();
    let noCode = false;
    return (snapshot) => {
        const read = snapshot.connector;
        const pairing = read.kind === "ready" ? read.connector.pairing : null;
        const failing =
            snapshot.pairingOpen &&
            pairing === null &&
            (read.kind === "read-failed" ||
                (read.kind === "ready" && read.connector.status === "failed") ||
                snapshot.actionError !== undefined);
        if (failing && !noCode)
            report("mobile_pairing_failed", { method: "direct", error_code: "unavailable" });
        noCode = failing;
        if (!pairing) return;
        if (pairing.status === "waiting" || pairing.status === "verifying") {
            if (snapshot.pairingOpen) inProgress.add(pairing.id);
            // The page closed, or the person chose Relay: the pairing is cancelled.
            else if (inProgress.delete(pairing.id))
                report("mobile_pairing_cancelled", { method: "direct" });
            return;
        }
        if (!inProgress.has(pairing.id)) return;
        // An unused code expiring is replaced; one a phone was checking timed out.
        if (pairing.status === "expired" && pairing.device === null) {
            inProgress.delete(pairing.id);
            return;
        }
        inProgress.delete(pairing.id);
        switch (pairing.status) {
            case "completed":
                report("mobile_pairing_completed", { method: "direct" });
                return;
            case "rejected":
            case "expired":
                report("mobile_pairing_failed", { method: "direct", error_code: pairing.status });
                return;
            case "failed":
                report("mobile_pairing_failed", { method: "direct", error_code: "unknown" });
                return;
            case "cancelled":
                report("mobile_pairing_cancelled", { method: "direct" });
                return;
        }
    };
}

/**
 * The store, with every snapshot its subscribers see observed, again whenever
 * the chosen method changes, and once more as the last of them leaves, which
 * closes the page: `open` is false then.
 */
function observed<S extends { get(): unknown; subscribe(listener: () => void): () => void }>(
    store: S,
    methods: MobilePairingMethods,
    observe: (snapshot: ReturnType<S["get"]>, open: boolean) => void,
): S {
    const read = () => store.get() as ReturnType<S["get"]>;
    let subscribers = 0;
    let methodUnsubscribe: (() => void) | undefined;
    return {
        ...store,
        subscribe(listener: () => void) {
            subscribers += 1;
            const unsubscribe = store.subscribe(() => {
                observe(read(), true);
                listener();
            });
            methodUnsubscribe ??= methods.subscribe(() => observe(read(), true));
            observe(read(), true);
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                subscribers -= 1;
                if (subscribers > 0) return;
                methodUnsubscribe?.();
                methodUnsubscribe = undefined;
                observe(read(), false);
            };
        },
    };
}

/** The pairing observers for one Happy Agent, with the method each page shows. */
export function mobilePairingObserveCreate(
    methods: MobilePairingMethods,
    report: MobilePairingReport,
): HappyAgentMobilePairingObserve {
    const method = (): AnalyticsMobilePairingMethod => methods.get().method;
    return {
        connector: (store) => observed(store, methods, directFollow(report)),
        onboarding: (store) => {
            const follow = relayFollow("onboarding", method, report);
            return observed(store, methods, (snapshot, open) =>
                follow(open ? relayPageOfOnboarding(snapshot) : RELAY_CLOSED),
            );
        },
        integration: (store) => {
            const follow = relayFollow("mobile_access", method, report);
            return observed(store, methods, (snapshot, open) =>
                follow(open ? relayPageOfIntegration(snapshot) : RELAY_CLOSED),
            );
        },
    };
}

/** The person picked a method on a pairing page's Direct | Relay choice. */
function mobilePairingMethodReport(
    output: MobilePairingMethodOutput,
    report: MobilePairingReport,
): void {
    report("mobile_pairing_option_selected", {
        from: output.from,
        to: output.to,
        surface: output.surface,
    });
}

/**
 * A server's gate kind as the catalog names it. The shared catalog has no
 * notifications gate yet: it is the phone's step, and Desktop draws none.
 */
const ONBOARDING_GATES = {
    profile: "profile",
    computer: "computer",
    mobileApp: "mobile_app",
    notifications: "unknown",
    inference: "inference",
    plugins: "plugins",
    teammates: "teammates",
    paymentMethod: "payment_method",
    payment: "payment",
    unknown: "unknown",
} as const satisfies Record<HappyAgentOnboardingGateKind, AnalyticsOnboardingGate>;

/** The signup chat's setup steps, by their gate's ID; any other is `unknown`. */
const CHAT_STEPS: ReadonlyMap<string, AnalyticsChatStep> = new Map([
    ["profile", "profile"],
    ["computer", "computer"],
    ["mobileApp", "mobile_app"],
    ["notifications", "notifications"],
    ["inference", "inference"],
    ["plugins", "plugins"],
    ["teammates", "teammates"],
    ["paymentMethod", "payment_method"],
    ["payment", "payment"],
]);
const chatStepOf = (gate: string): AnalyticsChatStep => CHAT_STEPS.get(gate) ?? "unknown";

/** The dialog each of the chat's cards opens, as the catalog names it. */
const CHAT_FORM_SCREENS: Partial<Record<AnalyticsChatStep, AnalyticsConfigScreen>> = {
    profile: "settings_profile",
    computer: "computer_add",
    inference: "provider_add",
    // The list of tools; the one picked in it opens `plugin_install` over it.
    plugins: "plugins",
    teammates: "invite_create",
    payment_method: "payment_method_add",
    payment: "credit_purchase",
};

/** Why a call of the chat did not work: never its message. */
function chatErrorCode(fault: HappyCloudOnboardingChatFault): AnalyticsErrorCode {
    // Answered well, with something this app could not read.
    if (fault.status !== undefined)
        return fault.status < 400 ? "unknown" : analyticsErrorCodeOfStatus(fault.status);
    switch (fault.code) {
        case "timed_out":
            return "timeout";
        case "unreachable":
        case "remote_unavailable":
            return "offline";
        case "sign_in_required":
            return "unauthorized";
        default:
            return "unknown";
    }
}

/** What was answered in the chat: an option by its ID only where the catalog lists it. */
function chatAnswerOf(
    how: HappyCloudOnboardingChatAnswerHow,
): Pick<
    AnalyticsEvents["onboarding_chat_prompt_answered"],
    "how" | "answer" | "option_index" | "picked_count" | "theme"
> {
    switch (how.kind) {
        case "option":
            return {
                how: "option",
                answer:
                    ANALYTICS_CHAT_ANSWERS.find((answer) => answer === how.optionId) ?? "unlisted",
                option_index: how.place,
            };
        case "options":
            return { how: "options", picked_count: how.picked };
        case "text":
            return { how: "text" };
        case "theme":
            return { how: "theme", theme: how.theme };
        case "stepDone":
            return { how: "step_done" };
        case "stepSkipped":
            return { how: "step_skipped" };
    }
}

/** The vendor of a sign-in found on this computer, as the catalog names it. */
function foundProviderKind(provider: string | undefined): AnalyticsProviderKind | undefined {
    if (provider === "claude-code") return "claude";
    if (provider === "xai") return "grok";
    return analyticsProviderKind(provider) ?? undefined;
}

const GATE_BLOCKS = {
    waitForAdmin: "waiting_on_owner",
    update: "update_required",
    unavailable: "unavailable",
} as const;

/** Whose a gate is: the reader's own, or the organization's. */
function gatePart(gate: HappyAgentOnboardingGate): "person" | "organization" {
    return gate.scope === "server" ? "organization" : "person";
}

/**
 * The account an event on one directory entry belongs to, as the catalog's
 * `identity` section defines it. A remote the roster has not described yet is
 * no account, rather than a guess at one.
 */
export function desktopAnalyticsAccountOf(
    entry: HappyAgentDirectoryEntry | undefined,
    viewer: HappyAgentCloudViewer | undefined,
): AnalyticsAccount {
    if (entry === undefined) return { kind: "none" };
    if (entry.happyCloud)
        return {
            kind: "happy_cloud",
            serverId: entry.instanceId,
            userId: viewer?.userId,
            owner: viewer?.owner,
        };
    if (entry.id === LOCAL_HAPPY_AGENT_ID || entry.authentication === "bearer")
        return { kind: "my_computer", agentId: entry.instanceId };
    if (entry.authentication === "workos" || entry.authentication === "oauth")
        return { kind: "team_server" };
    return { kind: "none" };
}

/**
 * Each Settings category as the catalog names it, by its address. Null is a
 * category the catalog has no screen for yet, which counts as `other`.
 */
const SETTINGS_SCREENS: Readonly<Record<string, AnalyticsScreen | null>> = {
    general: "settings_general",
    account: "settings_account",
    // Listed as Notifications: which of other people's things come to you.
    sharing: "settings_notifications",
    "mobile-access": "settings_mobile_access",
    voice: "settings_voice",
    browser: "settings_browser",
    members: "team_members",
    teams: "teams",
    handbook: "handbook",
    policies: "settings_policies",
    "system-monitor": "settings_system_monitor",
    instructions: "settings_instructions",
    providers: "model_providers",
    compute: "computers",
    tunnels: "settings_tunnels",
    repositories: "settings_repositories",
    usage: "settings_usage",
    secrets: "settings_secrets",
    plugins: "plugins",
    skills: null,
    administration: "settings_administration",
    payments: "settings_billing",
    danger: "settings_danger_zone",
    "file-tiers": "settings_file_tiers",
    experimental: "settings_experimental",
    debug: "settings_developer",
};

/**
 * The catalog's screen a place is: undefined for one it does not list, which
 * is `other`. A Surface's screen depends on its type, which `surfaceKind`
 * reads from the catalog the window already holds.
 */
export function desktopScreenOf(
    route: HappyAgentRoute,
    surfaceKind?: (surfaceId: string) => string | undefined,
): AnalyticsScreen | undefined {
    switch (route.kind) {
        case "home":
        case "happyAgent":
            return "home";
        case "chat":
            return "conversation";
        case "feed":
            return "activity";
        case "artifacts":
            return "artifacts";
        case "artifact":
            return "artifact";
        case "settings":
            return "settings";
        case "settingsSection":
            // An address naming no category opens General.
            return SETTINGS_SCREENS[route.section] === undefined
                ? "settings_general"
                : (SETTINGS_SCREENS[route.section] ?? undefined);
        case "plugins":
            return "plugins";
        case "plugin":
        case "settingsPlugin":
            return "plugin";
        case "handbook":
        case "settingsHandbookItem":
            return "handbook";
        case "settingsComputerMonitor":
            return "computer";
        case "settingsClusterSecret":
            return "settings_secret";
        case "userProfile":
            return "member_profile";
        case "vault":
            return "vault";
        case "surface":
            return surfaceKind?.(route.surfaceId) === "vault" ? "vault" : undefined;
        default:
            return undefined;
    }
}

/** Artifact types the catalog names; any other is left out. */
const ARTIFACT_TYPES: Partial<Record<HappyAgentArtifactType, AnalyticsArtifactType>> = {
    markdown: "markdown",
    html: "html",
    gen_ui: "gen_ui",
    image: "image",
    video: "video",
    document: "document",
};

/**
 * What kind of conversation a chat on an entry is, from its sidebar list:
 * undefined while that list has not loaded, so nothing is guessed.
 */
function conversationKindOf(
    entry: HappyAgentDirectoryEntry | undefined,
    chatId: string,
): AnalyticsEvents["screen_viewed"]["conversation_kind"] {
    if (entry === undefined || entry.projectsStatus !== "ready") return undefined;
    const bot = entry.bots.find((candidate) => candidate.conversation.id === chatId);
    if (bot) return bot.systemKey === "chief_of_staff" ? "chief_of_staff" : "bot";
    const inSubtasks = (subtasks: readonly HappyAgentBotSubtask[]): boolean =>
        subtasks.some(
            (subtask) => subtask.conversation.id === chatId || inSubtasks(subtask.subtasks),
        );
    if (
        entry.bots.some((candidate) => inSubtasks(candidate.subtasks)) ||
        entry.tasks.some((task) => task.conversation.id === chatId || inSubtasks(task.subtasks))
    )
        return "task";
    return "session";
}

/**
 * The catalog's code for a sign-in the shell refused, from the code it gave;
 * undefined for one the person stopped, which is no failure.
 */
export function desktopSignInErrorCode(
    code: string | undefined,
): AnalyticsSignInErrorCode | undefined {
    switch (code) {
        case "cancelled":
        case "closed":
            return undefined;
        case "not_found":
        case "not_a_happy_server":
            return "invalid_address";
        case "sign_in_unavailable":
            return "no_sign_in";
        case "remote_unavailable":
        case "timed_out":
        case "unreachable":
            return "unreachable";
        case "invalid_credentials":
            return "denied";
        case "expired":
        case "sign_in_expired":
        case "sign_in_required":
            return "expired";
        case "invalid_token":
            return "invalid_token";
        case "audience_mismatch":
        case "server_moved":
            return "wrong_server";
        case "rate_limited":
        case "locked":
            return "rate_limited";
        default:
            return "unknown";
    }
}

/** Why an invitation did not join, by Happy Cloud's reason or the join's. */
const INVITE_JOIN_ERROR_CODES: Record<DesktopCloudInviteJoinFailure, AnalyticsJoinErrorCode> = {
    invalid: "invalid",
    expired: "expired",
    revoked: "revoked",
    exhausted: "used_up",
    accepted: "already_accepted",
    emailMismatch: "email_mismatch",
    unreachable: "unreachable",
    failed: "unknown",
};

/** Why a server of the account's could not be added, from the shell's code. */
function joinErrorCode(code: string): AnalyticsJoinErrorCode {
    switch (code) {
        case "unreachable":
        case "remote_unavailable":
        case "timed_out":
            return "unreachable";
        default:
            return "unknown";
    }
}

/** How creating a server failed, from the shell's code. */
function createErrorCode(code: string): AnalyticsCreateErrorCode {
    switch (code) {
        case "unreachable":
        case "remote_unavailable":
        case "timed_out":
            return "offline";
        case "failed":
            return "unknown";
        default:
            return "refused";
    }
}

/** The Settings and configuration stores the facade follows, by kind. */
export interface DesktopConfigStores {
    readonly providers: HappyAgentProvidersStore;
    readonly providerSignIn: HappyAgentProviderSignInStore;
    readonly cloudProviders: HappyAgentCloudProvidersStore;
    readonly compute: HappyAgentComputeStore;
    readonly tunnels: HappyAgentTunnelsStore;
    readonly repositories: HappyAgentRepositoriesStore;
    readonly cloudTeams: HappyCloudTeamsStore;
    readonly plugins: HappyAgentPluginsStore;
    readonly secrets: HappyAgentSecretsStore;
    readonly clusterSecrets: HappyAgentClusterSecretsStore;
    readonly policies: HappyAgentPoliciesStore;
    readonly payments: HappyAgentPaymentsStore;
    readonly profile: HappyAgentProfileStore;
    readonly cloud: HappyAgentCloudStore;
    readonly onboardingSettings: HappyAgentOnboardingSettingsStore;
    readonly mobileConnector: HappyAgentMobileConnectorStore;
    readonly happyIntegration: HappyAgentIntegrationStore;
    readonly taskSettings: HappyAgentTaskSettingsStore;
    readonly surfaceSettings: HappyAgentSurfaceSettingsStore;
    readonly voiceSettings: HappyAgentVoiceSettingsStore;
    readonly members: HappyAgentMembersStore;
}

/** The window's own preference stores the facade follows, by kind. */
export interface DesktopWindowStores {
    readonly settings: HappyAgentSettingsStore;
    readonly appearance: AppearanceStore;
    readonly experiments: ExperimentsStore;
    readonly projectsVisibility: ProjectsVisibilityStore;
    readonly notifications: DesktopNotificationsStore;
    readonly attention: HappyAgentAttentionStore;
    readonly gptLive: GptLiveStore;
}

/** Each gate's own skip. */
const GATE_SKIPS = {
    profile: "gate.profile.skip",
    computer: "gate.computer.skip",
    mobile_app: "gate.mobile_app.skip",
    inference: "gate.inference.skip",
    plugins: "gate.plugins.skip",
    teammates: "gate.teammates.skip",
    payment_method: "gate.payment_method.skip",
    payment: "gate.payment.skip",
    unknown: "skip",
} as const satisfies Record<AnalyticsOnboardingGate, AnalyticsControl>;

/** Happy Cloud's sign-in buttons. */
const CLOUD_SIGN_INS = {
    apple: "sign_in.apple",
    google: "sign_in.google",
    github: "sign_in.github",
} as const satisfies Record<Exclude<CloudConnectSignInMethod, "email">, AnalyticsControl>;

/** Wraps one connection's Settings and configuration stores so their use is told. */
export interface HappyAgentConfigObserve {
    store<K extends keyof DesktopConfigStores>(
        kind: K,
        store: DesktopConfigStores[K],
    ): DesktopConfigStores[K];
}

/** How long a change to configuration may take to say how it ended before confirmation times out. */
const CONFIG_WAIT_MS = 2 * 60_000;

/** A store the facade can watch: a snapshot, and word when it changes. */
interface ObservedStore<T = unknown> {
    get(): T;
    subscribe(listener: () => void): () => void;
}
type StoreSnapshot<S extends ObservedStore> = ReturnType<S["get"]>;

/** What one call of a store's action says about the person's use of it. */
interface StoreUse<S extends ObservedStore> {
    readonly control?: AnalyticsControl;
    readonly detail?: {
        readonly target?: AnalyticsPlace;
        readonly is_on?: boolean;
        readonly provider_kind?: AnalyticsProviderKind;
    };
    /** The change to configuration it begins. */
    readonly config?: AnalyticsConfigAction;
    readonly provider?: AnalyticsProviderKind;
    /**
     * How the change ends, read from each snapshot after the call; undefined
     * while it goes on. A change whose action returns a promise ends with it,
     * and one with neither ends as soon as it is asked.
     */
    readonly ended?: (snapshot: StoreSnapshot<S>) => DesktopConfigEnding | undefined;
    /** How long `ended` is waited for; `CONFIG_WAIT_MS` by default. */
    readonly limitMs?: number;
    /** In the signup chat: it is the chat's own, and on no card. */
    readonly chatWide?: true;
    /** It leaves the onboarding step on top unfinished. */
    readonly leave?: AnalyticsLeaving;
}

type DesktopConfigEnding =
    | { readonly result: "ok" | "cancelled" }
    | { readonly result: "failed"; readonly error_code: AnalyticsConfigErrorCode };

/** Which of a store's actions say what, and the sheet it holds open, if any. */
interface StoreSpec<S extends ObservedStore> {
    readonly sheet?: (snapshot: StoreSnapshot<S>) => AnalyticsConfigScreen | undefined;
    readonly uses: {
        readonly [K in keyof S]?: NonNullable<S[K]> extends (...args: infer A) => unknown
            ? (snapshot: StoreSnapshot<S>, ...args: A) => StoreUse<S> | undefined
            : never;
    };
}

const CONFIG_TIMEOUT: DesktopConfigEnding = { result: "failed", error_code: "timeout" };
const CONFIG_OK: DesktopConfigEnding = { result: "ok" };

/** A change that failed with `error`, by its typed causes: never its message. */
function configFailed(error: unknown): DesktopConfigEnding {
    return desktopCancelled(error)
        ? { result: "cancelled" }
        : { result: "failed", error_code: configErrorCodeOf(error) };
}

/** Whether a thrown value says the person stopped what failed. */
function desktopCancelled(error: unknown): boolean {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (current.name === "AbortError") return true;
        if (current instanceof UserError && current.code === "cancelled") return true;
    }
    return false;
}

/** What a refused change's HTTP status says. */
function configErrorCodeOfStatus(status: number): AnalyticsConfigErrorCode {
    switch (status) {
        case 400:
        case 422:
            return "invalid_input";
        case 402:
            return "payment_required";
        default:
            return analyticsErrorCodeOfStatus(status);
    }
}

/** The typed codes a change's refusal may carry, as the catalog names them. */
const CONFIG_USER_ERROR_CODES: Readonly<Record<string, AnalyticsConfigErrorCode>> = {
    not_found: "not_found",
    forbidden: "forbidden",
    conflict: "conflict",
    unsupported: "unsupported",
    invalid: "invalid_input",
    invalid_fields: "invalid_input",
    invalid_credential: "invalid_credential",
    invalid_credentials: "invalid_credential",
    name_taken: "already_exists",
    offline: "offline",
    network: "offline",
    connection: "offline",
    rate_limited: "rate_limited",
};

/**
 * Why a change to configuration failed, from its cause chain: a server's
 * refusal by its status, a typed code, a request that never arrived, or a
 * timeout. Never its message.
 */
export function configErrorCodeOf(error: unknown): AnalyticsConfigErrorCode {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (current instanceof HappyAgentApiError) return configErrorCodeOfStatus(current.status);
        if (current instanceof HappyCloudRequestRefusal)
            return configErrorCodeOfStatus(current.status);
        if (current instanceof UserError && current.code !== undefined) {
            const code = CONFIG_USER_ERROR_CODES[current.code];
            if (code) return code;
        }
        if (current instanceof TypeError) return "offline";
        if (current.name === "TimeoutError") return "timeout";
    }
    return "unknown";
}

/** A change whose state says it failed with `error` once it has one, and ended well once it is gone. */
function configSlotEnding(
    slot: { readonly error?: unknown } | undefined,
    busy: boolean,
): DesktopConfigEnding | undefined {
    if (slot?.error !== undefined) return configFailed(slot.error);
    if (busy) return undefined;
    return CONFIG_OK;
}

/** How long after a failed read of who the reader is on a server it is asked again. */
const VIEWER_RETRY_MS = 60_000;

/** How soon the same screen may be counted again. */
const SCREEN_REPEAT_MS = 5_000;
/**
 * A Happy Cloud event that belongs to no server: the account's sign-in, a
 * failed create, and a server made or joined whose connection is not known
 * yet. The catalog's `identity.flow_accounts`.
 */
const HAPPY_CLOUD_SERVERLESS: unique symbol = Symbol("happyCloudServerless");

/**
 * The account an event is attributed to: a directory entry by its ID, Happy
 * Cloud with no server, or undefined for none.
 */
type AnalyticsSubject = string | typeof HAPPY_CLOUD_SERVERLESS | undefined;

/** How long a server made or joined may take to name its server ID before it goes without one. */
const DESTINATION_WAIT_MS = 10_000;

/** A lost sign-in the shell held longer than this for a window to take is not news. */
const SIGN_IN_LOSS_FRESH_MS = 10 * 60_000;

/** How long a switch the rail asked for may take to open before it counts as refused. */
const SWITCH_WAIT_MS = 10_000;

/** A failure older than this was not just met; opening an old conversation is not news. */
const FAILURE_FRESH_MS = 5 * 60_000;

/**
 * What kind of error a person was shown, from its cause chain: a Happy Agent
 * refusal by its HTTP status, a request that never arrived as `offline`.
 */
function errorCodeOf(error: unknown): AnalyticsErrorCode {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (current instanceof HappyAgentApiError)
            return analyticsErrorCodeOfStatus(current.status);
        if (current instanceof TypeError) return "offline";
        if (current.name === "TimeoutError") return "timeout";
    }
    return "unknown";
}

function providerTypeOf(failure: ConversationFailure | undefined): string | undefined {
    if (failure?.kind === "provider_error") return failure.providerType;
    return failure !== undefined && "provider" in failure ? failure.provider.type : undefined;
}

/**
 * A failure card the transcript draws: a terminal failure row with a time,
 * typed or not. A row that is the agent retrying by itself is not one.
 */
function failureRowOf(entry: ConversationEntry) {
    if (entry.kind !== "notice" || entry.variant !== "notice") return undefined;
    if (entry.occurredAt === undefined || entry.retry !== undefined) return undefined;
    if (entry.failure === undefined && entry.level !== "error") return undefined;
    return { id: entry.id, occurredAt: entry.occurredAt, failure: entry.failure };
}

interface ConversationObserveDeps {
    readonly workspace: HappyAgentWorkspaceStore;
    readonly models: HappyAgentModelStore;
    /** Failures already counted on this device. */
    readonly seen: AnalyticsSeen;
    /** Analytics is on and the window is on screen with the keyboard. */
    readonly foreground: () => boolean;
    /** The entries the conversation's main view last said it has on screen. */
    readonly entriesOnScreen: (conversationId: string) => ReadonlySet<string> | undefined;
    readonly chatFailureShown: (properties: AnalyticsEvents["chat_failure_shown"]) => void;
    readonly errorShown: (area: AnalyticsErrorArea, code: AnalyticsErrorCode) => void;
}

/**
 * Reads one Happy Agent's workspace for errors the person is looking at: a
 * fresh failure card or a message that could not be sent among the rows on
 * screen, a conversation that could not load while it is the main view, and
 * the file or diff tab on screen that could not be read. Each counts once it
 * is first on screen in a foreground window, and again only after it stopped
 * failing, however often the workspace notifies.
 */
function conversationObserve(deps: ConversationObserveDeps): () => void {
    let loadCounted: string | undefined;
    let filesCounted = new Set<string>();
    let rowsConversation: string | undefined;
    let sendsCounted = new Set<string>();
    const poolOf = (snapshot: HappyAgentWorkspaceSnapshot): boolean => {
        const conversation = snapshot.conversation;
        if (conversation.type !== "ready" || conversation.value.session.type !== "ready")
            return false;
        const providerId = conversation.value.session.value.providerId;
        const models = deps.models.get();
        return (
            models.type === "ready" &&
            (models.catalog.providers.find((provider) => provider.id === providerId)?.poolMembers
                ?.length ?? 0) > 0
        );
    };
    const targetOf = (snapshot: HappyAgentWorkspaceSnapshot, conversationId: string) => {
        const bot = snapshot.list.bots.find((entry) => entry.conversation.id === conversationId);
        if (!bot) return "session" as const;
        return bot.systemKey === "chief_of_staff" ? ("chief_of_staff" as const) : ("bot" as const);
    };
    return () => {
        const snapshot = deps.workspace.get();
        const foreground = deps.foreground();
        const filesFailing = new Set<string>();
        for (const tab of snapshot.fileTabs) {
            if (tab.document.type !== "error") continue;
            const key = `${tab.id}:${tab.presentationId}`;
            if (filesCounted.has(key)) {
                filesFailing.add(key);
                continue;
            }
            // The tab the main content is showing, not one waiting in the strip.
            if (!foreground || tab.placement !== "main" || tab.id !== snapshot.activeMainViewId)
                continue;
            filesFailing.add(key);
            deps.errorShown(
                tab.kind === "diff" ? "diff_load" : "file_load",
                errorCodeOf(tab.document.error),
            );
        }
        filesCounted = filesFailing;
        const conversation = snapshot.conversation;
        if (conversation.type === "error") {
            const key = snapshot.address.conversationId ?? "";
            if (loadCounted !== key && foreground && snapshot.activeMainViewId === undefined) {
                loadCounted = key;
                deps.errorShown("conversation_load", errorCodeOf(conversation.error));
            }
        } else loadCounted = undefined;
        if (conversation.type !== "ready") return;
        const conversationId = conversation.value.conversationId;
        if (rowsConversation !== conversationId) {
            rowsConversation = conversationId;
            sendsCounted = new Set();
        }
        // Rows count once they are on screen: the conversation shows rather
        // than a file, in a window the person is looking at.
        const onScreen = deps.entriesOnScreen(conversationId);
        if (!onScreen || !foreground || snapshot.displayedMainViewId !== undefined) return;
        const entries = conversation.value.entries;
        const now = Date.now();
        // The rows on screen are a few, and most often the newest.
        let found = 0;
        for (let index = entries.length - 1; index >= 0 && found < onScreen.size; index -= 1) {
            const entry = entries[index]!;
            const key = entryKey(entry);
            if (!onScreen.has(key)) continue;
            found += 1;
            if (entry.kind === "message") {
                if (entry.delivery !== "failed") sendsCounted.delete(key);
                else if (!sendsCounted.has(key)) {
                    sendsCounted.add(key);
                    deps.errorShown("message_send", errorCodeOf(entry.error));
                }
                continue;
            }
            const row = failureRowOf(entry);
            if (!row || now - row.occurredAt > FAILURE_FRESH_MS) continue;
            if (!deps.seen.first(row.id, now)) continue;
            const kind = analyticsFailureKind(row.failure?.kind);
            deps.chatFailureShown({
                kind,
                provider_kind: analyticsProviderKind(providerTypeOf(row.failure)),
                target: targetOf(snapshot, conversationId),
                session_client: "happy_agent",
                is_pool: kind === "no_account_available" || poolOf(snapshot),
                provider_error_code: analyticsProviderErrorCode(
                    row.failure?.kind === "provider_error" ? row.failure.code : null,
                ),
            });
        }
    };
}

/**
 * Says on the document whether this window reports, for the shell's
 * first-launch smoke to read: `off` when `DO_NOT_TRACK` or the Settings
 * switch turned it off, `on` otherwise (a build without a key still sends
 * nothing).
 */
function analyticsStateMark(enabled: boolean): void {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.happyAnalytics = enabled ? "on" : "off";
}

/**
 * Analytics for a run started with `DO_NOT_TRACK`, or a window on a Happy
 * Cloud server's own origin: no client, no observer, no storage but the
 * Settings switch, which still shows and keeps the person's own choice for
 * later runs. Every wrapped store is handed back unwrapped.
 */
function desktopAnalyticsDormant(preference: UsageAnalyticsStore): DesktopAnalytics {
    analyticsStateMark(false);
    return {
        preference,
        flags: desktopFlagsCreate({}).flags,
        appOpened: () => undefined,
        activity: () => undefined,
        cloudNetworkEvent: () => undefined,
        onboardingObserve: (store) => store,
        mobilePairingObserve: () => ({
            connector: (store) => store,
            onboarding: (store) => store,
            integration: (store) => store,
        }),
        mobilePairingMethodSelected: () => undefined,
        agentBrokenObserve: (store) => store,
        agentUpdateObserve: (store) => store,
        cloudObserve: () => ({
            onboarding: (store) => store,
            onboardingCompleted: () => undefined,
            onboardingChatActivity: () => undefined,
            members: (store) => store,
            viewerSource: () => undefined,
        }),
        cloudConnectReport: () => undefined,
        cloudInviteReport: () => undefined,
        cloudWaitlistReport: () => undefined,
        signInEnded: () => undefined,
        signInLossesFollow: () => undefined,
        wayChosen: () => undefined,
        accountSelected: () => undefined,
        screensFollow: () => undefined,
        configObserve: { store: (_kind, store) => store },
        windowObserve: (_kind, store) => store,
        cloudConnectObserve: (store) => store,
        waysObserve: (store) => store,
        inviteObserve: (store) => store,
        dispose: () => undefined,
    };
}

/**
 * The desktop's analytics: one client for the window, the common fields read
 * from the Happy Agent each event happened on, and the observers that turn
 * product state into catalog events. Development windows send nothing, and a
 * run started with `DO_NOT_TRACK` starts none of it.
 */
export function desktopAnalyticsCreate(options: {
    readonly development: boolean;
    readonly happyAgents: HappyAgentDirectoryStore;
    /** What the shell says about this machine; absent from older shells. */
    readonly system?: DesktopSystem;
    /** The shell was started with `DO_NOT_TRACK`; off for this window's whole life. */
    readonly doNotTrack?: boolean;
    readonly crashSubscribe?: HappyDesktopBridge["crashSubscribe"];
    /**
     * The window is served from a Happy Cloud server's own hostname. The
     * browser names that origin to PostHog on every cross-origin request, and
     * the origin names the server, so this window sends nothing.
     */
    readonly tenantOrigin?: boolean;
    /** The start page: while it shows, no account is on screen. */
    readonly welcome?: Pick<WelcomeStore, "get">;
    /** Replaces the PostHog client, for tests. */
    readonly client?: AnalyticsClient;
}): DesktopAnalytics {
    const preference = usageAnalyticsStoreCreate(usageAnalyticsPersistence());
    if (options.doNotTrack === true || options.tenantOrigin === true)
        return desktopAnalyticsDormant(preference);
    for (const key of OBSOLETE_KEYS) storageRemove(key);
    /**
     * Turning analytics off deletes the install ID. Until storage is seen
     * without it, nothing is sent, even once analytics is on again: the old
     * ID could still come back on the next start.
     */
    let installationDeleted = true;
    const installationDelete = (): boolean => {
        installationDeleted = installIdDelete();
        return installationDeleted;
    };
    // An opt-out a previous run could not finish deleting is finished now.
    if (!preference.get().usageAnalyticsEnabled) installationDelete();
    const reporting = (): boolean =>
        preference.get().usageAnalyticsEnabled && (installationDeleted || installationDelete());
    /**
     * This installation's id, read or made only right before a request that
     * may go. Turning analytics off deletes it, and the next one is new.
     */
    let installation: string | undefined;
    let installationRenew = false;
    const distinctId = (): string => {
        if (installation === undefined) {
            installation = installId(installationRenew);
            installationRenew = false;
        }
        return installation;
    };
    const client: AnalyticsClient =
        options.client ??
        analyticsClientCreate({
            // Development windows send nothing, except to a capture endpoint
            // on this machine.
            apiKey:
                options.development &&
                (__HAPPY_POSTHOG_HOST__ === null || !analyticsHostLoopback(__HAPPY_POSTHOG_HOST__))
                    ? undefined
                    : (__HAPPY_POSTHOG_API_KEY__ ?? undefined),
            ...(__HAPPY_POSTHOG_HOST__ === null ? {} : { host: __HAPPY_POSTHOG_HOST__ }),
            distinctId,
            enabled: reporting,
        });
    /** What analytics-only observers forget when analytics turns off. */
    const offResets = new Set<() => void>();
    /** Asked at start, once analytics is on again, and after a failure as the window comes to the front. */
    const flags = desktopFlagsCreate(client);
    offResets.add(flags.reset);
    const flagsAsk = (): void => {
        if (reporting()) flags.ask();
    };
    let crashStop: (() => void) | undefined;
    const crashesFollow = (): void => {
        crashStop?.();
        crashStop = reporting()
            ? options.crashSubscribe?.(__HAPPY_RENDERER_VERSION__, (crash) => {
                  track(onScreenId(), "app_crashed", {
                      process: crash.process,
                      reason: crash.reason,
                      crashed_version: analyticsVersion(crash.version),
                  });
              })
            : undefined;
    };
    const preferenceChanged = (): void => {
        crashesFollow();
        analyticsStateMark(reporting());
        if (preference.get().usageAnalyticsEnabled) {
            flagsAsk();
            return;
        }
        installation = undefined;
        installationRenew = true;
        installationDelete();
        for (const reset of offResets) reset();
    };
    const preferenceUnsubscribe = preference.subscribe(preferenceChanged);
    analyticsStateMark(reporting());
    flagsAsk();
    const os = desktopOs();

    /**
     * Who the reader is on each Happy Cloud server, read once per session
     * while analytics is on and kept in memory. Each connection's session
     * hands in its own source; a read answers only for the source that asked,
     * in the consent it was asked under, so an old session's answer never
     * stands for the next reader, nor one asked before analytics was turned
     * off and on again.
     */
    interface ViewerSource {
        readonly read: () => Promise<HappyAgentCloudViewer>;
        reading?: boolean;
        /** When a read failed; it is asked again only a while later. */
        failedAt?: number;
    }
    const viewers = new Map<string, HappyAgentCloudViewer>();
    const viewerSources = new Map<string, ViewerSource>();
    /** Turning analytics off starts a new one; a read from an earlier one is dropped. */
    let consentGeneration = 0;
    offResets.add(() => {
        consentGeneration += 1;
        viewers.clear();
        for (const source of viewerSources.values()) {
            source.reading = false;
            delete source.failedAt;
        }
    });
    const viewerRead = (happyAgentId: string): void => {
        const source = viewerSources.get(happyAgentId);
        if (!source || !reporting() || source.reading) return;
        if (source.failedAt !== undefined && Date.now() - source.failedAt < VIEWER_RETRY_MS) return;
        source.reading = true;
        const generation = consentGeneration;
        const current = (): boolean =>
            viewerSources.get(happyAgentId) === source && consentGeneration === generation;
        void source.read().then(
            (viewer) => {
                if (!current()) return;
                source.reading = false;
                delete source.failedAt;
                if (reporting()) viewers.set(happyAgentId, viewer);
            },
            () => {
                if (!current()) return;
                source.reading = false;
                source.failedAt = Date.now();
            },
        );
    };
    /** Reads who the reader is on every connected Happy Cloud server not read yet. */
    const viewersRead = (): void => {
        for (const entry of options.happyAgents.get().happyAgents)
            if (entry.happyCloud && entry.status === "connected" && !viewers.has(entry.id))
                viewerRead(entry.id);
    };

    /**
     * The fields every event carries, for the account it happened in: the
     * Happy Agent or server, or none. Happy Agent does not report its
     * operating system yet, so a remote one is unknown rather than guessed;
     * the local one is this machine.
     */
    const common = (subject: AnalyticsSubject): AnalyticsCommonProperties => {
        const happyAgentId = typeof subject === "string" ? subject : undefined;
        const entry =
            happyAgentId === undefined
                ? undefined
                : options.happyAgents.get().happyAgents.find((item) => item.id === happyAgentId);
        const local = happyAgentId === LOCAL_HAPPY_AGENT_ID;
        return {
            ...analyticsAccountProperties(
                subject === HAPPY_CLOUD_SERVERLESS
                    ? {
                          kind: "happy_cloud",
                          serverId: undefined,
                          userId: undefined,
                          owner: undefined,
                      }
                    : desktopAnalyticsAccountOf(
                          entry,
                          happyAgentId === undefined ? undefined : viewers.get(happyAgentId),
                      ),
            ),
            client: "desktop",
            device_class: "desktop",
            app_version: analyticsVersion(__HAPPY_RENDERER_VERSION__),
            flavor: analyticsFlavor({
                nightly: localWebBuild !== undefined,
                version: __HAPPY_RENDERER_VERSION__,
            }),
            os,
            os_version: analyticsOsVersion(options.system?.osVersion),
            arch: options.system?.arch ?? null,
            agent_os: local ? os : null,
            agent_location: entry ? (local ? "local" : "remote") : null,
            happy_agent_version: analyticsVersion(entry?.version),
        };
    };
    const track = <E extends AnalyticsEventName>(
        /** The account it happened in. */
        subject: AnalyticsSubject,
        event: E,
        properties: AnalyticsEvents[E],
        trackOptions?: AnalyticsTrackOptions,
    ): void => client.track(event, { ...common(subject), ...properties }, trackOptions);

    // What must still be said when the window goes away, each sent at once by
    // beacon because nothing queued after this moment would leave.
    const closers = new Set<() => void>();
    const closing = (): void => {
        for (const closer of closers) closer();
    };
    window.addEventListener("pagehide", closing);

    const modelOf = (model: HappyAgentActivityModel): AnalyticsModelProperties => ({
        model_family: analyticsModelFamily(model.modelId),
        model_provider_kind: analyticsProviderKind(model.providerType),
        // The shared analytics catalog can lag the levels a model offers.
        effort: ANALYTICS_EFFORTS.find((level) => level === model.effort) ?? null,
    });

    const errorThrottle = analyticsErrorThrottleCreate();
    const failuresSeen = analyticsSeenCreate();
    offResets.add(errorThrottle.clear);
    offResets.add(failuresSeen.clear);
    const errorShown = (
        happyAgentId: string,
        area: AnalyticsErrorArea,
        code: AnalyticsErrorCode,
    ): void => {
        // Nothing is remembered for a window that does not report.
        if (!reporting()) return;
        if (errorThrottle.allow(area, code, Date.now()))
            track(happyAgentId, "error_shown", { area, code });
    };

    const outages = analyticsOutageTrackerCreate();
    const activeId = (): string =>
        options.happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID;
    /** The Happy Agent an open outage is on, so its end is reported there. */
    let outageAgent = LOCAL_HAPPY_AGENT_ID;
    // An outage that began while analytics was off is never reported.
    offResets.add(outages.reset);
    const connectionCheck = (): void => {
        if (!reporting()) return;
        const id = activeId();
        const entry = options.happyAgents.get().happyAgents.find((item) => item.id === id);
        const ended = outages.observe(
            {
                agentId: entry?.id,
                transport: id === LOCAL_HAPPY_AGENT_ID ? "local" : "remote",
                down:
                    entry === undefined || entry.status === "connected"
                        ? undefined
                        : entry.protocolMismatch !== undefined
                          ? "version_mismatch"
                          : entry.signIn !== undefined
                            ? "auth_expired"
                            : entry.status === "disconnected"
                              ? "unreachable"
                              : "unknown",
                visible: windowVisible(),
            },
            Date.now(),
        );
        if (ended) track(outageAgent, "agent_connection_lost", ended);
        outageAgent = id;
    };
    const outageClose = (): void => {
        const ended = outages.close(Date.now());
        if (ended) track(outageAgent, "agent_connection_lost", ended, { beacon: true });
    };
    closers.add(outageClose);

    /** The rows the open conversation's main view last had on screen, and where. */
    let onScreen:
        | {
              readonly happyAgentId: string;
              readonly conversationId: string;
              readonly viewer: HappyAgentTraceViewer;
              readonly entryIds: ReadonlySet<string>;
          }
        | undefined;
    offResets.add(() => {
        onScreen = undefined;
    });
    // The conversation the person is looking at: the active Happy Agent's open one.
    let followed:
        | { readonly workspace: unknown; readonly check: () => void; readonly stop: () => void }
        | undefined;
    const conversationFollow = (): void => {
        const id = activeId();
        const session = options.happyAgents
            .get()
            .happyAgents.find((item) => item.id === id)?.session;
        if (followed?.workspace !== session?.workspace) {
            followed?.stop();
            followed = undefined;
            if (session) {
                const check = conversationObserve({
                    workspace: session.workspace,
                    models: session.models,
                    seen: failuresSeen,
                    // Nothing is remembered for a window that does not report.
                    foreground: () => preference.get().usageAnalyticsEnabled && windowFocused(),
                    // Rows reported by a list that has since unmounted, or is
                    // hidden behind another surface such as Settings, are not
                    // on screen; a list shown again still has them.
                    entriesOnScreen: (conversationId) =>
                        onScreen?.happyAgentId === id &&
                        onScreen.conversationId === conversationId &&
                        onScreen.viewer.live()
                            ? onScreen.entryIds
                            : undefined,
                    chatFailureShown: (properties) => track(id, "chat_failure_shown", properties),
                    errorShown: (area, code) => errorShown(id, area, code),
                });
                followed = {
                    workspace: session.workspace,
                    check,
                    stop: session.workspace.subscribe(check),
                };
            }
        }
        followed?.check();
    };
    /** The account on screen: none while the start page shows. */
    const onScreenId = (): string | undefined =>
        options.welcome?.get().welcomeAcknowledged === false ? undefined : activeId();
    /**
     * Whose the window's own welcome is: a first launch's until it is
     * acknowledged, then one shown again with no account here usable.
     */
    const welcomeSurface = (): "first_launch" | "add_account" =>
        options.welcome?.get().welcomeAcknowledged === false ? "first_launch" : "add_account";
    const accountKindOf = (happyAgentId: string | undefined) =>
        desktopAnalyticsAccountOf(
            happyAgentId === undefined
                ? undefined
                : options.happyAgents.get().happyAgents.find((item) => item.id === happyAgentId),
            undefined,
        ).kind;

    /** A team server's sign-in holds the account on screen: its session ended. */
    const serverSignInShown = (): boolean => {
        const id = onScreenId();
        if (id === undefined) return false;
        const entry = options.happyAgents.get().happyAgents.find((item) => item.id === id);
        return entry?.signIn !== undefined && accountKindOf(id) === "team_server";
    };

    /**
     * Where the person is, in memory only: the place last arrived at, which
     * the next arrival says as its `previous_screen`, and the step, gate or
     * screen under any sheet or dialog, where a change made on a sheet began.
     * `none` until the first arrival since launch, or since analytics was
     * turned on again.
     */
    interface PlaceShown {
        readonly place: AnalyticsPlace;
        /** The account its events go to. */
        readonly subject: AnalyticsSubject;
        /** On a getting-in step, whose sign-in it is. */
        readonly surface?: AnalyticsSignInSurface;
        readonly at: number;
    }
    const PLACE_NONE: PlaceShown = { place: "none", subject: undefined, at: 0 };
    let placeTop = PLACE_NONE;
    let placeBase = PLACE_NONE;
    /** Says `next` is on top, and hands back what was. */
    const placeArrive = (
        next: AnalyticsPlace,
        subject: AnalyticsSubject,
        options: { readonly surface?: AnalyticsSignInSurface; readonly sheet?: true } = {},
    ): AnalyticsPlace => {
        const previous = placeTop.place;
        placeTop = {
            place: next,
            subject,
            ...(options.surface ? { surface: options.surface } : {}),
            at: Date.now(),
        };
        if (!options.sheet) placeBase = placeTop;
        return previous;
    };
    /**
     * The signup chat on screen, one opening of it, in memory only: the
     * prompts shown, and when it was asked for, arrived, and last answered.
     */
    interface ChatOpening {
        readonly store: HappyCloudOnboardingChatStore;
        readonly subject: AnalyticsSubject;
        readonly surface: AnalyticsSignInSurface;
        /** When its first request went; absent where analytics came on after it. */
        readonly openedAt?: number;
        arrivedAt?: number;
        answeredAt?: number;
        /** Each prompt shown, by the agent item it belongs to. */
        readonly prompts: Map<string, ChatPromptShown>;
        /** The cards something was pressed on here, by their agent item. */
        readonly acted: Set<string>;
        /** The screen says its server did not connect. */
        connectFailing: boolean;
        readonly stop: () => void;
    }
    type ChatPromptAbout = Pick<
        AnalyticsEvents["onboarding_chat_prompt_shown"],
        "prompt" | "topic" | "step" | "focus" | "option_count" | "prompt_index"
    >;
    interface ChatPromptShown {
        readonly about: ChatPromptAbout;
        readonly at: number;
    }
    let chatOpening: ChatOpening | undefined;
    /** Chats analytics was turned off over: when they were asked for is forgotten. */
    const chatsForgotten = new WeakSet<HappyCloudOnboardingChatStore>();
    offResets.add(() => {
        if (!chatOpening) return;
        chatOpening.stop();
        chatsForgotten.add(chatOpening.store);
        chatOpening = undefined;
    });
    /** The chat, or a sheet over it. */
    const inChat = (): boolean => chatOpening !== undefined && placeBase.place === "step_interview";
    /** The chat itself, with no sheet over it: what is pressed is a card's, or the chat's own. */
    const onChat = (): boolean => inChat() && placeTop.place === "step_interview";
    /** The setup step whose card the chat has open. */
    const chatStep = (): AnalyticsChatStep | undefined => {
        const input = chatOpening?.store.get().input;
        return input?.kind === "step" ? chatStepOf(input.step) : undefined;
    };
    /** Complete is under way or done: leaving the chat now is no leaving. */
    const chatFinishing = (store: HappyCloudOnboardingChatStore): boolean => {
        const chat = store.get();
        return chat.completed !== undefined || (chat.completing && chat.trouble === undefined);
    };
    /** What every event of the chat says of its opening. */
    const chatAbout = (opening: ChatOpening) => {
        const { avatar } = opening.store.get();
        return { surface: opening.surface, ...(avatar ? { interview_avatar: avatar } : {}) };
    };

    /** The gate a place under any sheet is, if it is one; in the chat, its card's. */
    const placeGate = (): AnalyticsOnboardingGate | undefined => {
        const step = inChat() ? chatStep() : undefined;
        return ANALYTICS_ONBOARDING_GATES.find(
            (gate) => gate === step || placeBase.place === `gate_${gate}`,
        );
    };
    const placeStep = (): AnalyticsStep | undefined =>
        ([...ANALYTICS_LOCAL_SETUP_STEPS, ...ANALYTICS_GETTING_IN_STEPS] as const).find(
            (step) => placeBase.place === `step_${step}`,
        );

    /**
     * The sheets and dialogs open over the place under them, in the order
     * they opened: the last is on top. Each is keyed by the store that holds it.
     */
    const sheets: { readonly key: object; readonly screen: AnalyticsConfigScreen }[] = [];
    /** What says the place under the sheets again, once the last of them closes. */
    const baseForgets = new Set<() => void>();
    const sheetSay = (screen: AnalyticsConfigScreen): void => {
        // One sheet handing over to another of the same screen is one arrival.
        if (placeTop !== placeBase && placeTop.place === screen) return;
        track(placeBase.subject, "screen_viewed", {
            screen,
            previous_screen: placeArrive(screen, placeBase.subject, { sheet: true }),
        });
    };
    /** A store's sheet opened, changed, or closed: undefined is none open. */
    const sheetUpdate = (key: object, screen: AnalyticsConfigScreen | undefined): void => {
        const index = sheets.findIndex((sheet) => sheet.key === key);
        if (sheets[index]?.screen === screen || (index === -1 && screen === undefined)) return;
        const wasTop = index !== -1 && index === sheets.length - 1;
        if (index !== -1) sheets.splice(index, 1);
        if (!reporting()) return;
        if (screen !== undefined) {
            sheets.push({ key, screen });
            sheetSay(screen);
            return;
        }
        if (!wasTop) return;
        const top = sheets.at(-1);
        if (top) sheetSay(top.screen);
        else {
            // The place under them arrives again.
            for (const forget of baseForgets) forget();
            walksCheck();
            screenCheck();
        }
    };
    offResets.add(() => {
        placeTop = PLACE_NONE;
        placeBase = PLACE_NONE;
        sheets.length = 0;
    });

    /** What a control adds about itself. */
    interface ControlDetail {
        readonly target?: AnalyticsPlace;
        readonly is_on?: boolean;
        readonly provider_kind?: AnalyticsProviderKind;
    }
    /** A control was used on the place on top; nothing on a core screen. */
    const controlUse = (
        control: AnalyticsControl,
        detail: ControlDetail = {},
        /** The signup chat's own, on none of its cards. */
        chatWide = false,
    ): void => {
        const screen = placeTop.place;
        if (!reporting() || !analyticsPlaceTracked(screen)) return;
        // On the chat itself a control says its card's step; on a sheet, its gate.
        const step = onChat() && !chatWide ? chatStep() : undefined;
        const gate = onChat() ? undefined : placeGate();
        const card = inChat() && !chatWide ? chatOpening?.store.get().awaiting : undefined;
        if (card) chatOpening?.acted.add(card);
        track(placeTop.subject, "control_used", {
            screen,
            control,
            ...detail,
            ...(gate ? { gate } : {}),
            ...(step ? { step } : {}),
            ...(placeTop.surface ? { surface: placeTop.surface } : {}),
        });
    };
    /** The step on top was left unfinished. A gate's leaving is its walk's to say. */
    const stepLeave = (how: AnalyticsLeaving): void => {
        const step = placeStep();
        if (!reporting() || step === undefined) return;
        track(placeBase.subject, "onboarding_left", {
            step,
            how,
            duration: analyticsDuration(Date.now() - placeBase.at),
            ...(placeBase.surface ? { surface: placeBase.surface } : {}),
        });
        // Said once: what comes next is a new arrival.
        placeBase = { ...placeBase, at: Date.now() };
    };

    /** What happened in a signup chat, told only of the one on screen. */
    const chatActivity = (
        subject: AnalyticsSubject,
        activity: HappyCloudOnboardingChatActivity,
    ): void => {
        const opening = chatOpening;
        if (!reporting() || !opening || opening.subject !== subject) return;
        switch (activity.kind) {
            case "answered": {
                opening.answeredAt = activity.at;
                const shown = opening.prompts.get(activity.replyTo);
                if (!shown) return;
                const { prompt, ...about } = shown.about;
                if (prompt === "complete") return;
                // A step finished on another device is answered by this app too.
                if (activity.how.kind === "stepDone" && !opening.acted.has(activity.replyTo))
                    return;
                track(subject, "onboarding_chat_prompt_answered", {
                    ...about,
                    prompt,
                    ...chatAnswerOf(activity.how),
                    duration: analyticsDuration(Math.max(0, activity.at - shown.at)),
                    ...chatAbout(opening),
                });
                return;
            }
            case "failed": {
                const asked =
                    activity.replyTo === null
                        ? undefined
                        : opening.prompts.get(activity.replyTo)?.about;
                track(subject, "onboarding_chat_failed", {
                    action: activity.action,
                    error_code: chatErrorCode(activity.fault),
                    ...(activity.action === "complete"
                        ? { prompt: "complete" as const }
                        : asked
                          ? {
                                prompt: asked.prompt,
                                ...(asked.step ? { step: asked.step } : {}),
                            }
                          : {}),
                    ...chatAbout(opening),
                });
                return;
            }
            case "completed":
                if (opening.arrivedAt === undefined) return;
                track(subject, "onboarding_chat_completed", {
                    duration: analyticsDuration(Date.now() - opening.arrivedAt),
                    prompt_count: opening.prompts.size,
                    ...chatAbout(opening),
                });
                return;
            case "linkOpened":
                return controlUse("chat.open_link", {}, true);
            case "videoPlayed":
                return controlUse("chat.play_video", {}, true);
            case "signInReopened":
                // ChatGPT's is the one sign-in a card waits for itself.
                return controlUse("sign_in.open_browser", { provider_kind: "codex" });
            case "commandCopied":
                return controlUse("gate.computer.copy_command");
        }
    };

    /** How one change to configuration ended. */
    type ConfigEnding =
        | { readonly result: "ok" | "cancelled" }
        | { readonly result: "failed"; readonly error_code: AnalyticsConfigErrorCode };
    /**
     * A change to configuration began on the place on top: `config_started`
     * now, and the ending it hands back says `config_ended` once. Nothing
     * starts on a core screen, nor while analytics is off; an ending after
     * analytics was turned off and on again is dropped.
     */
    const configBegin = (
        action: AnalyticsConfigAction,
        providerKind?: AnalyticsProviderKind,
    ):
        | ((ending: ConfigEnding, continuation?: "sign_in_required" | "next_step") => void)
        | undefined => {
        const rail = action === "account_switch";
        const screen = rail ? "account_switcher" : placeTop.place;
        if (!reporting() || (screen !== "account_switcher" && !analyticsPlaceTracked(screen)))
            return undefined;
        const gate = rail ? undefined : placeGate();
        const change: AnalyticsConfigChange = {
            action,
            surface: rail
                ? "other"
                : placeStep() !== undefined || gate !== undefined
                  ? "onboarding"
                  : analyticsPlaceTracked(placeBase.place)
                    ? "settings"
                    : "other",
            screen,
            ...(providerKind ? { provider_kind: providerKind } : {}),
            ...(gate ? { gate } : {}),
        };
        const subject = rail ? onScreenId() : placeTop.subject;
        const startedAt = Date.now();
        const generation = consentGeneration;
        track(subject, "config_started", change);
        let ended = false;
        return (ending: ConfigEnding, continuation?: "sign_in_required" | "next_step") => {
            if (ended || generation !== consentGeneration) return;
            ended = true;
            if (continuation)
                track(subject, "setup_step", { setup_kind: "plugin", step: continuation });
            track(subject, "config_ended", {
                ...change,
                ...ending,
                duration: analyticsDuration(Date.now() - startedAt),
            });
        };
    };

    const pendingChanges = new Set<() => void>();
    const changesStop = (): void => {
        for (const stop of pendingChanges) stop();
    };
    offResets.add(changesStop);

    /**
     * Follows a store after an action began a change, until `ended` reads its
     * end from a snapshot, or confirmation times out. Its own subscription keeps the store answering meanwhile.
     */
    const configFollow = <T>(
        store: { get(): T; subscribe(listener: () => void): () => void },
        ended: (snapshot: T) => ConfigEnding | undefined,
        end: (ending: ConfigEnding) => void,
        limitMs = CONFIG_WAIT_MS,
    ): void => {
        let stopped = false;
        let unsubscribe = (): void => undefined;
        const stop = (): void => {
            stopped = true;
            pendingChanges.delete(stop);
            clearTimeout(timer);
            unsubscribe();
        };
        const check = (): void => {
            if (stopped) return;
            const ending = ended(store.get());
            if (ending === undefined) return;
            stop();
            end(ending);
        };
        pendingChanges.add(stop);
        const timer = setTimeout(() => {
            stop();
            end(CONFIG_TIMEOUT);
        }, limitMs);
        check();
        if (stopped) return;
        unsubscribe = store.subscribe(check);
        if (stopped) unsubscribe();
        else check();
    };

    /**
     * Wraps a store so the person's use of it is told: each action `uses`
     * names says its control, begins its change and leaves its step, and the
     * sheet `sheet` reads from it is on screen while anything shows the store.
     * The store handed back behaves exactly as the one given.
     */
    const storeObserve = <S extends ObservedStore>(store: S, spec: StoreSpec<S>): S => {
        const key = {};
        let subscribers = 0;
        const sheetCheck = (): void => {
            if (spec.sheet)
                sheetUpdate(
                    key,
                    subscribers > 0 ? spec.sheet(store.get() as StoreSnapshot<S>) : undefined,
                );
        };
        const wrapped = {
            ...store,
            subscribe(listener: () => void) {
                subscribers += 1;
                const unsubscribe = store.subscribe(() => {
                    sheetCheck();
                    listener();
                });
                sheetCheck();
                let released = false;
                return () => {
                    if (released) return;
                    released = true;
                    unsubscribe();
                    subscribers -= 1;
                    sheetCheck();
                };
            },
        } as unknown as Record<PropertyKey, unknown>;
        const actions = store as unknown as Record<string, unknown>;
        const uses = spec.uses as Record<
            string,
            ((snapshot: StoreSnapshot<S>, ...args: never[]) => StoreUse<S> | undefined) | undefined
        >;
        for (const [name, useOf] of Object.entries(uses)) {
            const action = actions[name];
            if (typeof action !== "function" || useOf === undefined) continue;
            wrapped[name] = (...args: never[]) => {
                const use = reporting()
                    ? useOf(store.get() as StoreSnapshot<S>, ...args)
                    : undefined;
                if (use?.control) controlUse(use.control, use.detail, use.chatWide);
                const end = use?.config ? configBegin(use.config, use.provider) : undefined;
                if (use?.leave) stepLeave(use.leave);
                const result: unknown = (action as (...args: never[]) => unknown)(...args);
                if (end) {
                    if (result instanceof Promise)
                        result.then(
                            () => end({ result: "ok" }),
                            (error: unknown) => {
                                // These typed replies advance the form. The request succeeded,
                                // but the installation has not become active yet.
                                if (use?.config === "plugin_configure") {
                                    if (error instanceof HappyAgentPluginNextStepError)
                                        return end(CONFIG_OK, "next_step");
                                    if (error instanceof HappyAgentPluginSignInRequiredError)
                                        return end(CONFIG_OK, "sign_in_required");
                                }
                                end(
                                    desktopCancelled(error)
                                        ? { result: "cancelled" }
                                        : {
                                              result: "failed",
                                              error_code: configErrorCodeOf(error),
                                          },
                                );
                            },
                        );
                    else if (use?.ended)
                        configFollow(
                            store as ObservedStore<StoreSnapshot<S>>,
                            use.ended,
                            end,
                            use.limitMs,
                        );
                    else end({ result: "ok" });
                }
                return result;
            };
        }
        return wrapped as S;
    };

    /** A credential's vendor on Happy Cloud, as the catalog names it. */
    const cloudFlowKind = (flow: HappyAgentCloudProviderAddFlow): AnalyticsProviderKind =>
        flow.kind === "apiKey"
            ? (analyticsProviderKind(flow.vendor) ?? "other")
            : flow.kind === "chatgpt"
              ? "codex"
              : flow.kind;
    /** A Happy Agent provider's vendor, by its configured type. */
    const providerKindOf = (
        snapshot: HappyAgentProvidersSnapshot,
        providerId: string,
    ): AnalyticsProviderKind | undefined =>
        analyticsProviderKind(snapshot.providers.find((entry) => entry.id === providerId)?.type) ??
        undefined;
    const signInKindOf = (
        snapshot: HappyAgentProviderSignInSnapshot,
        providerId: string,
    ): AnalyticsProviderKind | undefined =>
        analyticsProviderKind(snapshot.accounts.get(providerId)?.cli) ?? undefined;
    const provider = (kind: AnalyticsProviderKind | undefined) =>
        kind ? { detail: { provider_kind: kind }, provider: kind } : {};
    const setting = (control: AnalyticsControl, isOn?: boolean): StoreUse<ObservedStore> => ({
        control,
        ...(isOn === undefined ? {} : { detail: { is_on: isOn } }),
    });
    /** On a server's profile gate its own words, elsewhere the account's. */
    const profileControl = (gate: AnalyticsControl, account: AnalyticsControl): AnalyticsControl =>
        placeGate() === "profile" ? gate : account;

    /**
     * ChatGPT signing in in the browser, which the chat's AI card waits for
     * itself, with no dialog; nor is there one once it is done.
     */
    const chatGptInCard = (snapshot: HappyAgentCloudProvidersSnapshot): boolean => {
        const add = snapshot.add;
        if (!inChat() || add?.flow.kind !== "chatgpt" || add.anchor) return false;
        if (add.phase === "done") return true;
        return add.signIn
            ? add.signIn.method === "browser"
            : snapshot.browserSignIns.has("codex") && add.deviceChosen !== true;
    };
    /** A provider was just opened, which may start its sign-in with the same press. */
    let providerOpening = false;
    /** An amount was just chosen in the chat, by the person or by the purchase about to follow. */
    let amountChosen = false;

    /** What each Settings and configuration store says, by its kind. */
    const CONFIG_SPECS: {
        readonly [K in keyof DesktopConfigStores]: StoreSpec<DesktopConfigStores[K]>;
    } = {
        providers: {
            sheet: (snapshot) =>
                snapshot.customProviderEditor
                    ? "provider_custom"
                    : snapshot.providerDetail
                      ? "provider_account"
                      : undefined,
            uses: {
                providerEnabledUpdate: (snapshot, providerId, enabled) => ({
                    control: enabled ? "provider.connect" : "provider.disconnect",
                    ...provider(providerKindOf(snapshot, providerId)),
                    config: enabled ? "provider_connect" : "provider_disconnect",
                    ended: (next) => {
                        const entry = next.providers.find((item) => item.id === providerId);
                        if (entry?.saving) return undefined;
                        return next.saveError ? configFailed(next.saveError) : CONFIG_OK;
                    },
                }),
                providerDetailOpen: (snapshot, providerId) => ({
                    control: "open",
                    detail: {
                        target: "provider_account",
                        ...((kind) => (kind ? { provider_kind: kind } : {}))(
                            providerKindOf(snapshot, providerId),
                        ),
                    },
                }),
                providerDetailClose: () => ({ control: "close" }),
                credentialAdd: (snapshot, providerId) => ({
                    control: "provider.connect",
                    ...provider(providerKindOf(snapshot, providerId)),
                    config: "provider_connect",
                }),
                credentialEnabledUpdate: (snapshot, providerId, _credentialId, enabled) => ({
                    control: enabled ? "provider.connect" : "provider.disconnect",
                    ...provider(providerKindOf(snapshot, providerId)),
                }),
                credentialRemove: (snapshot, providerId, credentialId) => ({
                    control: "provider.disconnect",
                    ...provider(providerKindOf(snapshot, providerId)),
                    config: "provider_disconnect",
                    ended: (next) => {
                        const entry = next.providers.find((item) => item.id === providerId);
                        if (entry?.credentials?.saving.has(credentialId)) return undefined;
                        return next.saveError ? configFailed(next.saveError) : CONFIG_OK;
                    },
                }),
                customProviderCreateOpen: () => ({
                    control: "provider.add",
                    detail: { provider_kind: "other" },
                }),
                customProviderEditOpen: () => ({ control: "edit" }),
                customProviderEditorClose: () => ({ control: "close" }),
                customProviderSave: () => ({
                    control: "save",
                    config: "provider_connect",
                    provider: "other",
                    ended: (next) =>
                        configSlotEnding(
                            next.customProviderEditor,
                            next.customProviderEditor?.saving === true,
                        ),
                }),
                customProviderRemove: () => ({
                    control: "provider.disconnect",
                    detail: { provider_kind: "other" },
                    config: "provider_disconnect",
                    provider: "other",
                    ended: (next) =>
                        configSlotEnding(
                            next.customProviderEditor,
                            next.customProviderEditor?.removing === true,
                        ),
                }),
            },
        },
        providerSignIn: {
            sheet: (snapshot) =>
                snapshot.tokenEditor
                    ? "provider_api_key"
                    : snapshot.signInDialog
                      ? "provider_sign_in"
                      : undefined,
            uses: {
                signInStart: (snapshot, providerId) => ({
                    control: "provider.sign_in",
                    ...provider(signInKindOf(snapshot, providerId)),
                    config: "provider_sign_in",
                    limitMs: 10 * 60_000,
                    ended: (next) => {
                        const account = next.accounts.get(providerId);
                        if (account === undefined) return CONFIG_OK;
                        if (account.error) return configFailed(account.error);
                        return account.operation === null ? CONFIG_OK : undefined;
                    },
                }),
                signInDialogOpen: (snapshot, providerId) => ({
                    control: "provider.sign_in",
                    ...provider(signInKindOf(snapshot, providerId)),
                }),
                signInDialogClose: () => ({ control: "close" }),
                signInCodeSubmit: () => ({ control: "continue" }),
                signInCancel: () => ({ control: "cancel" }),
                tokenEditorOpen: (snapshot, providerId) => ({
                    control: "provider.connect",
                    ...provider(signInKindOf(snapshot, providerId)),
                }),
                tokenEditorClose: () => ({ control: "close" }),
                tokenSave: (snapshot) => ({
                    control: "save",
                    config: "provider_connect",
                    ...(snapshot.tokenEditor
                        ? provider(signInKindOf(snapshot, snapshot.tokenEditor.providerId))
                        : {}),
                    ended: (next) =>
                        configSlotEnding(next.tokenEditor, next.tokenEditor?.saving === true),
                }),
            },
        },
        cloudProviders: {
            sheet: (snapshot) => {
                if (snapshot.add && !chatGptInCard(snapshot))
                    return snapshot.add.signIn ? "provider_sign_in" : "provider_add";
                if (snapshot.pluginEditor) return "provider_models";
                switch (snapshot.detail?.action?.kind) {
                    case undefined:
                        return snapshot.detail ? "provider_account" : undefined;
                    case "remove":
                        return "provider_remove_confirm";
                    case "secret":
                        return "provider_api_key";
                    default:
                        return "provider_account";
                }
            },
            uses: {
                addOpen: (_snapshot, options) => {
                    providerOpening = true;
                    queueMicrotask(() => {
                        providerOpening = false;
                    });
                    return {
                        control: onChat() ? "chat.step_start" : "provider.add",
                        ...(options?.flow
                            ? { detail: { provider_kind: cloudFlowKind(options.flow) } }
                            : {}),
                    };
                },
                credentialAddOpen: () => ({ control: "provider.add" }),
                credentialReauthStart: () => ({
                    control: "provider.sign_in",
                    config: "provider_sign_in",
                }),
                addFlowSelect: (_snapshot, flow) => ({
                    control: "provider.add",
                    detail: { provider_kind: cloudFlowKind(flow) },
                }),
                addClose: (snapshot) => {
                    if (!snapshot.add || (chatGptInCard(snapshot) && snapshot.add.phase === "done"))
                        return undefined;
                    return { control: onChat() ? "chat.step_cancel" : "close" };
                },
                apiKeySubmit: (snapshot) => cloudAddUse(snapshot, "provider.connect"),
                awsKeysSubmit: (snapshot) => cloudAddUse(snapshot, "provider.connect"),
                setupTokenSubmit: (snapshot) => cloudAddUse(snapshot, "provider.connect"),
                signInStart: (snapshot) => {
                    const use = cloudAddUse(snapshot, "provider.sign_in");
                    if (!inChat()) return use;
                    const { control, ...change } = use;
                    // One press in the chat is one control, whatever it starts.
                    if (providerOpening) return change;
                    if (!onChat()) return { control, ...change };
                    return {
                        ...change,
                        control: snapshot.add?.error ? "retry" : "chat.step_start",
                    };
                },
                signInCodeSubmit: () => ({ control: "continue" }),
                signInCallbackSubmit: () => ({ control: "continue" }),
                credentialRemove: (_snapshot, _connectionId, credentialId) => ({
                    control: "confirm",
                    config: "provider_disconnect",
                    ended: (next) =>
                        next.credentialsSaving.has(credentialId)
                            ? undefined
                            : next.saveError
                              ? configFailed(next.saveError)
                              : CONFIG_OK,
                }),
                credentialRemoveOpen: () => ({ control: "provider.disconnect" }),
                detailOpen: () => ({ control: "open", detail: { target: "provider_account" } }),
                detailClose: () => ({ control: "close" }),
                detailActionCancel: () => ({ control: "cancel" }),
                connectionRenameOpen: () => ({ control: "edit" }),
                credentialRenameOpen: () => ({ control: "edit" }),
                credentialReplaceOpen: () => ({ control: "edit" }),
                credentialSecretSave: () => ({
                    control: "save",
                    config: "provider_connect",
                    ended: (next) =>
                        next.detail?.phase === "busy"
                            ? undefined
                            : next.detail?.error
                              ? { result: "failed", error_code: "unknown" }
                              : CONFIG_OK,
                }),
                connectionNameSave: () => ({ control: "save" }),
                credentialLabelSave: () => ({ control: "save" }),
                pluginProviderOpen: () => ({ control: "provider.models" }),
                pluginProviderClose: () => ({ control: "close" }),
                pluginModelUpdate: (_snapshot, _modelId, selected) => ({
                    control: "provider.models",
                    detail: { is_on: selected },
                }),
                pluginProviderSave: () => ({
                    control: "save",
                    config: "provider_models_change",
                    ended: (next) =>
                        next.pluginEditor === undefined
                            ? CONFIG_OK
                            : next.saveError
                              ? configFailed(next.saveError)
                              : undefined,
                }),
                pluginProviderRemove: () => ({
                    control: "provider.disconnect",
                    config: "provider_disconnect",
                    ended: (next) =>
                        next.pluginEditor === undefined
                            ? CONFIG_OK
                            : next.saveError
                              ? configFailed(next.saveError)
                              : undefined,
                }),
            },
        },
        compute: {
            sheet: (snapshot) =>
                snapshot.machineDeletion
                    ? "computer_remove_confirm"
                    : snapshot.machineAdd
                      ? "computer_add"
                      : snapshot.machineDetail
                        ? "computer"
                        : undefined,
            uses: {
                machineAddOpen: () => ({ control: "computer.add" }),
                machineAddClose: () => ({ control: "close" }),
                machineAddCreate: () => ({
                    control: "continue",
                    config: "computer_add",
                    ended: (next) =>
                        next.machineAdd?.step === "failed"
                            ? configFailed(next.machineAdd.error)
                            : next.machineAdd?.step === "creating"
                              ? undefined
                              : CONFIG_OK,
                }),
                machineDetailOpen: () => ({ control: "open", detail: { target: "computer" } }),
                machineDetailClose: () => ({ control: "close" }),
                machineSave: () => ({
                    control: "save",
                    config: "computer_rename",
                    ended: (next) =>
                        next.machineDetail?.step === "failed"
                            ? configFailed(next.machineDetail.error)
                            : next.machineDetail?.step === "saving"
                              ? undefined
                              : CONFIG_OK,
                }),
                machineDeleteOpen: () => ({ control: "computer.remove" }),
                machineDeleteClose: () => ({ control: "cancel" }),
                machineDelete: () => ({
                    control: "confirm",
                    config: "computer_remove",
                    ended: (next) =>
                        next.machineDeletion?.step === "failed"
                            ? configFailed(next.machineDeletion.error)
                            : next.machineDeletion?.step === "deleting"
                              ? undefined
                              : CONFIG_OK,
                }),
            },
        },
        tunnels: {
            sheet: (snapshot) => (snapshot.tunnelAdd ? "tunnel_add" : undefined),
            uses: {
                tunnelAddOpen: () => ({ control: "tunnel.add" }),
                tunnelAddClose: () => ({ control: "close" }),
                joinTokenCreate: () => ({
                    control: "continue",
                    config: "tunnel_add",
                    ended: (next) =>
                        next.tunnelAdd?.step === "failed"
                            ? configFailed(next.tunnelAdd.error)
                            : next.tunnelAdd?.step === "creating"
                              ? undefined
                              : CONFIG_OK,
                }),
                tunnelRenameOpen: () => ({ control: "edit" }),
                tunnelRenameClose: () => ({ control: "close" }),
                tunnelRename: () => ({
                    control: "save",
                    config: "tunnel_rename",
                    ended: (next) =>
                        next.tunnelRename?.step === "failed"
                            ? configFailed(next.tunnelRename.error)
                            : next.tunnelRename?.step === "saving"
                              ? undefined
                              : CONFIG_OK,
                }),
                tunnelRemoveOpen: () => ({ control: "tunnel.remove" }),
                tunnelRemoveClose: () => ({ control: "cancel" }),
                tunnelRemove: () => ({
                    control: "confirm",
                    config: "tunnel_remove",
                    ended: (next) =>
                        next.tunnelRemoval?.step === "failed"
                            ? configFailed(next.tunnelRemoval.error)
                            : next.tunnelRemoval?.step === "removing"
                              ? undefined
                              : CONFIG_OK,
                }),
                routeAddOpen: () => ({ control: "tunnel.add" }),
                routeAddClose: () => ({ control: "close" }),
                routeCreate: () => ({
                    control: "save",
                    config: "tunnel_route_add",
                    ended: (next) =>
                        next.routeAdd?.step === "failed"
                            ? configFailed(next.routeAdd.error)
                            : next.routeAdd?.step === "creating"
                              ? undefined
                              : CONFIG_OK,
                }),
                routeRemoveOpen: () => ({ control: "remove" }),
                routeRemoveClose: () => ({ control: "cancel" }),
                routeRemove: () => ({
                    control: "confirm",
                    config: "tunnel_route_remove",
                    ended: (next) =>
                        next.routeRemoval?.step === "failed"
                            ? configFailed(next.routeRemoval.error)
                            : next.routeRemoval?.step === "removing"
                              ? undefined
                              : CONFIG_OK,
                }),
            },
        },
        repositories: {
            sheet: (snapshot) => (snapshot.add ? "repository_add" : undefined),
            uses: {
                addOpen: () => ({ control: "repository.add" }),
                addClose: () => ({ control: "close" }),
                addCheck: () => ({ control: "retry" }),
                addSubmit: () => ({
                    control: "save",
                    config: "repository_add",
                    ended: (next) => configSlotEnding(next.add, next.add?.submitting === true),
                }),
                repositoryOpen: () => ({ control: "open" }),
                repositoryClose: () => ({ control: "close" }),
                repositoryNameSave: repositoryEdit,
                repositoryDefaultBranchUpdate: repositoryEdit,
                repositoryCredentialUpdate: repositoryEdit,
                repositoryCheck: () => ({ control: "retry" }),
                repositoryDelete: () => ({
                    control: "repository.remove",
                    config: "repository_remove",
                }),
            },
        },
        cloudTeams: {
            sheet: (snapshot) =>
                snapshot.deletion
                    ? "team_delete_confirm"
                    : snapshot.details
                      ? snapshot.details.teamId === undefined
                          ? "team_create"
                          : "team_rename"
                      : snapshot.open?.pick
                        ? "team_add_member"
                        : snapshot.open
                          ? "team"
                          : undefined,
            uses: {
                teamOpen: () => ({ control: "open", detail: { target: "team" } }),
                teamClose: () => ({ control: "back" }),
                teamDetailsOpen: () => ({ control: "team.rename" }),
                teamCreateOpen: () => ({ control: "team.create" }),
                teamDetailsClose: () => ({ control: "close" }),
                teamDetailsSave: (snapshot) => ({
                    control: "save",
                    config: snapshot.details?.teamId === undefined ? "team_create" : "team_rename",
                    ended: (next) => configSlotEnding(next.details, next.details?.saving === true),
                }),
                teamPermissionUpdate: (_snapshot, _permissionId, held) => ({
                    control: "policy.edit",
                    detail: { is_on: held },
                    config: "team_permission_change",
                    ended: (next) =>
                        configSlotEnding(next.open, next.open?.permissionsSaving !== undefined),
                }),
                teamPeoplePickOpen: () => ({ control: "team.add_member" }),
                teamTeamsPickOpen: () => ({ control: "team.add_member" }),
                teamPickToggle: () => ({ control: "member.open" }),
                teamPickAdd: () => ({
                    control: "confirm",
                    config: "team_member_add",
                    ended: (next) =>
                        configSlotEnding(next.open?.pick, next.open?.pick?.saving === true),
                }),
                teamPickClose: () => ({ control: "close" }),
                teamPersonRemove: () => ({
                    control: "team.remove_member",
                    config: "team_member_remove",
                    ended: (next) => configSlotEnding(next.open, next.open?.removing !== undefined),
                }),
                teamTeamRemove: () => ({
                    control: "team.remove_member",
                    config: "team_member_remove",
                    ended: (next) => configSlotEnding(next.open, next.open?.removing !== undefined),
                }),
                teamDeleteOpen: () => ({ control: "team.delete" }),
                teamDeleteClose: () => ({ control: "cancel" }),
                teamDelete: () => ({
                    control: "confirm",
                    config: "team_delete",
                    ended: (next) =>
                        configSlotEnding(next.deletion, next.deletion?.deleting === true),
                }),
            },
        },
        plugins: {
            uses: {
                pluginInstall: () => ({ control: "plugin.install", config: "plugin_install" }),
                installationRemove: () => ({
                    control: "plugin.uninstall",
                    config: "plugin_uninstall",
                }),
                installationConfigure: () => ({
                    control: "plugin.configure",
                    config: "plugin_configure",
                }),
                installationConnect: () => ({
                    control: "plugin.configure",
                    config: "plugin_configure",
                }),
                installationDisconnect: () => ({
                    control: "plugin.disable",
                    config: "plugin_disable",
                }),
                installationEnabledUpdate: (_snapshot, _installationId, enabled) => ({
                    control: enabled ? "plugin.enable" : "plugin.disable",
                    config: enabled ? "plugin_enable" : "plugin_disable",
                }),
            },
        },
        secrets: {
            uses: { secretCreate: () => ({ control: "secret.add", config: "secret_add" }) },
        },
        clusterSecrets: {
            uses: {
                secretCreate: () => ({ control: "secret.add", config: "secret_add" }),
                secretUpdate: () => ({ control: "save", config: "secret_add" }),
                secretDelete: () => ({ control: "secret.remove", config: "secret_remove" }),
            },
        },
        policies: {
            uses: {
                policyCreate: () => ({ control: "policy.save", config: "policy_save" }),
                policyUpdate: () => ({ control: "policy.save", config: "policy_save" }),
                policyEnabledUpdate: (_snapshot, _policyId, _version, enabled) => ({
                    control: "policy.edit",
                    detail: { is_on: enabled },
                    config: "policy_save",
                }),
                policyDelete: () => ({ control: "remove", config: "policy_save" }),
                checkOpen: () => ({ control: "open" }),
                checkToolSelect: (_snapshot, tool) => ({
                    control: tool === null ? "back" : "open",
                }),
                checkClose: () => ({ control: "close" }),
            },
        },
        payments: {
            uses: {
                topUpPresetSelect: () => {
                    if (!inChat()) return { control: "billing.buy_credit" };
                    // Buying the amount on show chooses it first, with the same press.
                    amountChosen = true;
                    queueMicrotask(() => {
                        if (amountChosen) controlUse("billing.buy_credit");
                        amountChosen = false;
                    });
                    return undefined;
                },
                topUpCustomSelect: () => ({ control: "billing.buy_credit" }),
                topUpSubmit: (snapshot) => {
                    amountChosen = false;
                    return {
                        control: onChat()
                            ? "chat.step_start"
                            : placeGate() === "payment"
                              ? "gate.payment.buy"
                              : "billing.buy_credit",
                        config: "credit_purchase",
                        limitMs: 30 * 60_000,
                        ended: paymentEnding("topUp", snapshot),
                    };
                },
                methodSetup: (snapshot) => ({
                    control: onChat()
                        ? "chat.step_start"
                        : placeGate() === "payment_method"
                          ? "gate.payment_method.add"
                          : "billing.add_payment_method",
                    config: "payment_method_add",
                    limitMs: 30 * 60_000,
                    ended: paymentEnding("setup", snapshot),
                }),
                portalOpen: (snapshot) => ({
                    control: "billing.open_portal",
                    config: "billing_portal_open",
                    ended: paymentEnding("portal", snapshot),
                }),
                capSave: () => ({
                    control: "billing.spend_cap",
                    config: "spend_cap_change",
                    ended: (next) =>
                        next.capSaving
                            ? undefined
                            : next.actionError
                              ? configFailed(next.actionError)
                              : CONFIG_OK,
                }),
            },
        },
        profile: {
            sheet: (snapshot) => (snapshot.photoCrop ? "profile_photo" : undefined),
            uses: {
                profileSave: () => ({
                    control: profileControl("gate.profile.save", "save"),
                    config: "profile_save",
                }),
                profileCreate: () => ({ control: "gate.profile.save" }),
                photoChoose: () => ({
                    control: profileControl("gate.profile.photo", "profile.edit_photo"),
                }),
                photoStageChoose: () => ({
                    control: profileControl("gate.profile.photo", "profile.edit_photo"),
                }),
                photoCropConfirm: () => ({
                    control: "confirm",
                    ...(placeGate() === "profile"
                        ? {}
                        : { config: "profile_photo_change" as const }),
                }),
                photoCropCancel: () => ({ control: "cancel" }),
                photoRemove: () => ({
                    control: "remove",
                    config: "profile_photo_change",
                }),
                profileRevert: () => ({ control: "cancel" }),
            },
        },
        cloud: {
            uses: {
                cloudAccountConnect: () => ({
                    control: "account.sign_in_again",
                    config: "assistant_sign_in",
                    limitMs: 10 * 60_000,
                    ended: (next) =>
                        next.error
                            ? configFailed(next.error)
                            : next.status === "connected"
                              ? CONFIG_OK
                              : undefined,
                }),
                cloudAccountDisconnect: () => ({
                    control: "account.sign_out",
                    config: "account_sign_out",
                    ended: (next) =>
                        next.disconnecting
                            ? undefined
                            : next.error
                              ? configFailed(next.error)
                              : CONFIG_OK,
                }),
            },
        },
        onboardingSettings: {
            uses: {
                gateRequirementUpdate: () => ({ control: "edit", config: "setting_save" }),
                taskAutoArchiveMinutesUpdate: () => ({ control: "edit", config: "setting_save" }),
                happyMcpEnabledUpdate: () => ({
                    control: "edit",
                    config: "setting_save",
                    ended: ({ happyMcp }) =>
                        happyMcp?.saving
                            ? undefined
                            : happyMcp?.saveError
                              ? configFailed(happyMcp.saveError)
                              : CONFIG_OK,
                }),
            },
        },
        mobileConnector: {
            sheet: (snapshot) =>
                snapshot.removal
                    ? "phone_unpair_confirm"
                    : snapshot.pairingOpen
                      ? "pair_phone"
                      : undefined,
            uses: {
                pairingOpen: () => ({ control: "phone.pair" }),
                pairingClose: () => ({ control: "close" }),
                pairingConfirm: () => ({ control: "pair.emoji_match" }),
                pairingReject: () => ({ control: "pair.emoji_mismatch" }),
                deviceRemoveRequest: () => ({ control: "phone.unpair" }),
                deviceRemoveCancel: () => ({ control: "cancel" }),
                deviceRemoveConfirm: () => ({
                    control: "confirm",
                    config: "phone_unpair",
                    ended: (next) =>
                        next.removal?.pending
                            ? undefined
                            : next.removal?.error !== undefined
                              ? { result: "failed", error_code: "unknown" }
                              : CONFIG_OK,
                }),
            },
        },
        happyIntegration: {
            sheet: (snapshot) => (snapshot.setup ? "pair_phone" : undefined),
            uses: {
                happyIntegrationDisconnectRequest: () => ({ control: "phone.unpair" }),
                happyIntegrationDisconnect: () => ({
                    control: "confirm",
                    config: "phone_unpair",
                    ended: (next) =>
                        next.disconnecting
                            ? undefined
                            : next.disconnectError
                              ? configFailed(next.disconnectError)
                              : CONFIG_OK,
                }),
                happyIntegrationReconnect: () => ({ control: "phone.pair" }),
                mobileManagementCancel: () => ({ control: "cancel" }),
                mobileManagementConfirm: () => ({ control: "confirm" }),
            },
        },
        taskSettings: {
            uses: {
                taskAutoJoinUpdate: (_snapshot, enabled) =>
                    setting("setting.notification_kind", enabled),
            },
        },
        surfaceSettings: {
            uses: {
                surfaceAutoJoinUpdate: (_snapshot, enabled) =>
                    setting("setting.notification_kind", enabled),
            },
        },
        members: {
            uses: {
                memberUpdate: (_snapshot, memberId) => ({
                    control: "member.change_role",
                    config: "member_role_change",
                    ended: (next) => memberEnding(next, memberId),
                }),
                memberRemove: (_snapshot, memberId) => ({
                    control: "member.remove",
                    config: "member_remove",
                    ended: (next) => memberEnding(next, memberId),
                }),
                externalUserRemove: () => ({ control: "member.remove" }),
                inviteEmailCreate: () => ({
                    control: "invite.send_email",
                    config: "invite_email_send",
                    ended: (next) => inviteEnding(next, "email"),
                }),
                inviteLinkCreate: () => ({
                    control: "invite.create_link",
                    config: "invite_link_create",
                    ended: (next) => inviteEnding(next, "link"),
                }),
                inviteResend: () => ({ control: "invite.send_email" }),
                inviteRevoke: (_snapshot, inviteId) => ({
                    control: "invite.revoke",
                    config: "invite_revoke",
                    ended: (next) => {
                        const invite = next.invites.find((item) => item.id === inviteId);
                        if (invite?.saving) return undefined;
                        return next.inviteNotice?.type === "refused"
                            ? configFailed(next.inviteNotice.error)
                            : CONFIG_OK;
                    },
                }),
                inviteNoticeDismiss: () => ({ control: "close" }),
                serverLeave: () => ({ control: "account.remove", config: "server_leave" }),
                serverDelete: () => ({ control: "remove", config: "server_delete" }),
            },
        },
        voiceSettings: {
            uses: {
                controllerModelUpdate: () => voiceSave("setting.default_model"),
                controllerEffortUpdate: () => voiceSave("setting.default_effort"),
                controllerSpeedUpdate: () => voiceSave("edit"),
                promptSave: () => voiceSave("save"),
                promptReset: () => voiceSave("remove"),
                promptDraftCancel: () => ({ control: "cancel" }),
            },
        },
    };

    function repositoryEdit(): StoreUse<DesktopConfigStores["repositories"]> {
        return {
            control: "save",
            config: "repository_edit",
            ended: (next) =>
                next.open ? configSlotEnding(next.open, next.open.saving) : { result: "cancelled" },
        };
    }

    /** A voice setting the Happy Agent keeps, saved once it answered. */
    function voiceSave(control: AnalyticsControl): StoreUse<DesktopConfigStores["voiceSettings"]> {
        return {
            control,
            config: "setting_save",
            ended: (next) =>
                next.saving ? undefined : next.error ? configFailed(next.error) : CONFIG_OK,
        };
    }
    /** A member's change or removal, once the server answered it. */
    function memberEnding(
        snapshot: HappyAgentMembersSnapshot,
        memberId: string,
    ): DesktopConfigEnding | undefined {
        const member = snapshot.members.find((item) => item.id === memberId);
        if (member?.saving) return undefined;
        return member?.refusal ? configFailed(member.refusal) : CONFIG_OK;
    }
    /** An invite asked for, once the server made it or refused it. */
    function inviteEnding(
        snapshot: HappyAgentMembersSnapshot,
        kind: "link" | "email",
    ): DesktopConfigEnding | undefined {
        if (snapshot.inviteCreating === kind) return undefined;
        return snapshot.inviteNotice?.type === "refused"
            ? configFailed(snapshot.inviteNotice.error)
            : CONFIG_OK;
    }

    /** A provider's add sheet submitted: its vendor's connect or sign-in, and how the sheet ends. */
    function cloudAddUse(
        snapshot: HappyAgentCloudProvidersSnapshot,
        control: "provider.connect" | "provider.sign_in",
    ): StoreUse<HappyAgentCloudProvidersStore> {
        const kind = snapshot.add ? cloudFlowKind(snapshot.add.flow) : undefined;
        return {
            control,
            ...provider(kind),
            config: control === "provider.sign_in" ? "provider_sign_in" : "provider_connect",
            ...(control === "provider.sign_in" ? { limitMs: 10 * 60_000 } : {}),
            ended: (next) => {
                const add = next.add;
                if (add === undefined) return { result: "cancelled" };
                if (add.error) return { result: "failed", error_code: "unknown" };
                return add.phase === "done" ? CONFIG_OK : undefined;
            },
        };
    }

    /**
     * A payment page opened: the change ends once the server shows what it
     * made, or the page could not be opened.
     */
    function paymentEnding(
        redirect: "setup" | "topUp" | "portal",
        before: HappyAgentPaymentsSnapshot,
    ): (snapshot: HappyAgentPaymentsSnapshot) => DesktopConfigEnding | undefined {
        let opened = false;
        let checkout: string | undefined;
        return (next) => {
            if (!opened) {
                if (next.actionError && next.actionError !== before.actionError)
                    return configFailed(next.actionError);
                if (next.opened !== redirect) return undefined;
                opened = true;
                checkout = next.openedTopUpId;
            }
            if (redirect === "portal") return CONFIG_OK;
            if (redirect === "topUp")
                return checkout && next.paidTopUpId === checkout ? CONFIG_OK : undefined;
            return next.account?.paymentMethod && !before.account?.paymentMethod
                ? CONFIG_OK
                : undefined;
        };
    }

    /** The window's own preferences, which Settings › General and Notifications change. */
    const WINDOW_SPECS: {
        readonly [K in keyof DesktopWindowStores]: StoreSpec<DesktopWindowStores[K]>;
    } = {
        settings: {
            uses: {
                defaultModelUpdate: () => setting("setting.default_model"),
                defaultEffortUpdate: () => setting("setting.default_effort"),
                defaultPermissionModeUpdate: () => setting("setting.permission_mode"),
                previewUpdatesUpdate: (_snapshot, enabled) =>
                    setting("setting.auto_update", enabled),
                modelEnabledUpdate: (_snapshot, _key, enabled) =>
                    setting("provider.models", enabled),
            },
        },
        appearance: {
            uses: {
                // In the signup chat a look picked is its question's answer.
                appearanceSelect: () => (inChat() ? undefined : setting("setting.theme")),
                appearanceToggle: () => setting("setting.theme"),
                avatarsAnimatedUpdate: (_snapshot, animated) =>
                    setting("setting.animated_avatars", animated),
                toolCallsGroupedUpdate: (_snapshot, grouped) =>
                    setting("setting.group_tool_calls", grouped),
            },
        },
        experiments: {
            uses: {
                featureUpdate: (_snapshot, _feature, enabled) =>
                    setting("setting.experiment", enabled),
            },
        },
        projectsVisibility: {
            uses: {
                projectsHiddenUpdate: (_snapshot, _connectionId, hidden) =>
                    setting("setting.hide_projects", hidden),
            },
        },
        notifications: {
            uses: {
                dockBadgeShownUpdate: (_snapshot, shown) =>
                    setting("setting.notification_kind", shown),
                subtaskUnreadShownUpdate: (_snapshot, shown) =>
                    setting("setting.highlight_subtasks", shown),
            },
        },
        attention: {
            uses: {
                completionSoundUpdate: () => setting("setting.notification_kind"),
                messageSoundUpdate: () => setting("setting.notification_kind"),
                botMutedUpdate: (_snapshot, _connectionId, _botId, muted) =>
                    setting("setting.notifications", !muted),
            },
        },
        gptLive: {
            uses: {
                gptLiveEnabledUpdate: (_snapshot, enabled) => setting("setting.voice", enabled),
            },
        },
    };

    /** A server's onboarding: its gates' own controls, invites and tools. */
    const GATE_SPEC: StoreSpec<HappyAgentOnboardingStore> = {
        sheet: (snapshot) =>
            snapshot.pluginDialog === undefined
                ? undefined
                : snapshot.pluginDialog.form
                  ? "plugin_configure"
                  : "plugin_install",
        uses: {
            gateContinue: (snapshot, gateId) => {
                // The chat leaves a step that is done by itself.
                if (inChat()) return undefined;
                const gate = snapshot.flow?.gates.find((entry) => entry.id === gateId);
                if (!gate || gate.status === "done" || gate.status === "skipped")
                    return { control: "gate.continue" };
                return { control: GATE_SKIPS[ONBOARDING_GATES[gate.kind]] };
            },
            gateSkip: (snapshot, gateId) => {
                const gate = snapshot.flow?.gates.find((entry) => entry.id === gateId);
                return gate ? { control: GATE_SKIPS[ONBOARDING_GATES[gate.kind]] } : undefined;
            },
            inviteEmailSend: () => ({
                control: "gate.teammates.send_email",
                config: "invite_email_send",
                ended: (next) =>
                    next.invites.creating === "email"
                        ? undefined
                        : next.invites.error !== undefined
                          ? { result: "failed", error_code: "unknown" }
                          : CONFIG_OK,
            }),
            inviteLinkCreate: () => ({
                control: "gate.teammates.copy_link",
                config: "invite_link_create",
                ended: (next) =>
                    next.invites.creating === "link"
                        ? undefined
                        : next.invites.error !== undefined
                          ? { result: "failed", error_code: "unknown" }
                          : CONFIG_OK,
            }),
            pluginDialogOpen: () => ({
                control: onChat() ? "chat.step_start" : "gate.plugins.install",
            }),
            pluginDialogClose: () => ({ control: "close" }),
            pluginDialogBack: () => ({ control: "back" }),
            pluginFormOpen: () => ({ control: "gate.plugins.configure" }),
            pluginToolOpen: (snapshot) =>
                // A tool opens only from its job's dialog.
                snapshot.pluginDialog?.kind === "job"
                    ? { control: "gate.plugins.install" }
                    : undefined,
            pluginFormSubmit: (snapshot) => {
                const pluginId = snapshot.pluginDialog?.form?.pluginId;
                return {
                    control: "gate.plugins.configure",
                    config: "plugin_configure",
                    ended: (next) => {
                        const form = next.pluginDialog?.form;
                        if (form?.pluginId !== pluginId) return CONFIG_OK;
                        return form?.refusal
                            ? { result: "failed", error_code: "invalid_input" }
                            : undefined;
                    },
                };
            },
            pluginSignInOpen: () => ({ control: "gate.plugins.install" }),
        },
    };
    const gateComputerSpec = (
        store: HappyAgentOnboardingComputerStore,
    ): StoreSpec<HappyAgentOnboardingComputerStore> => ({
        uses: {
            thisComputerUse: () => {
                if (!onChat()) return { control: "gate.computer.add" };
                const local = store.thisComputer?.get();
                const stopped =
                    local?.state.kind === "failed" ||
                    local?.state.kind === "revoked" ||
                    local?.error !== undefined;
                return { control: stopped ? "retry" : "chat.step_start" };
            },
            // The chat's dialog for another machine, left for this computer.
            remoteUpdate: (_snapshot, remote) =>
                inChat() && !remote ? { control: "back" } : undefined,
        },
    });
    /** What was found on this computer, imported or looked for again from the signup chat. */
    const DISCOVERY_SPEC: StoreSpec<HappyAgentInferenceDiscoveryStore> = {
        uses: {
            itemImport: (snapshot, itemId) => {
                if (!inChat()) return undefined;
                const kind = foundProviderKind(
                    snapshot.items.find((item) => item.id === itemId)?.provider,
                );
                return {
                    control: "chat.import_found",
                    ...(kind ? { detail: { provider_kind: kind } } : {}),
                };
            },
            itemsImport: () => (inChat() ? { control: "chat.import_found" } : undefined),
            searchStart: () => (inChat() ? { control: "retry" } : undefined),
        },
    };
    /** The signup chat's own buttons; an answer is never one. */
    const CHAT_SPEC: StoreSpec<HappyCloudOnboardingChatStore> = {
        sheet: (snapshot) =>
            snapshot.form ? CHAT_FORM_SCREENS[chatStepOf(snapshot.form.step)] : undefined,
        uses: {
            completeTap: (snapshot) =>
                snapshot.status === "completable" &&
                !snapshot.pending &&
                !snapshot.completing &&
                !snapshot.completed
                    ? { control: "chat.complete", chatWide: true }
                    : undefined,
            handoffOpen: (snapshot, _gateId, replyTo) =>
                snapshot.awaiting === replyTo && !snapshot.handoff && !snapshot.completed
                    ? { control: "chat.handoff_open" }
                    : undefined,
            handoffClose: (snapshot) => (snapshot.handoff ? { control: "close" } : undefined),
            answerRetry: (snapshot) => (snapshot.error?.retry ? { control: "retry" } : undefined),
            formOpen: (snapshot, gateId, replyTo, opener) => {
                if (snapshot.awaiting !== replyTo || snapshot.form) return undefined;
                const target = CHAT_FORM_SCREENS[chatStepOf(gateId)];
                return opener === "main"
                    ? { control: "chat.step_start" }
                    : { control: "open", ...(target ? { detail: { target } } : {}) };
            },
            formClose: (snapshot, _replyTo, closing) =>
                snapshot.form && closing === "closed" ? { control: "close" } : undefined,
        },
    };
    /** Leaving the signup chat, unless it is finishing or has not come on screen yet. */
    const chatLeave = (leave: AnalyticsLeaving): { readonly leave?: AnalyticsLeaving } =>
        chatOpening && inChat() && !chatFinishing(chatOpening.store) ? { leave } : {};
    /** Local setup's phone step, or a server's mobile app gate. */
    const MOBILE_STEP_SPEC: StoreSpec<HappyMobileOnboardingStore> = {
        uses: {
            happyMobileConnect: () => ({
                control: placeGate() === "mobile_app" ? "gate.mobile_app.pair" : "get_app.pair",
            }),
            happyMobileSkip: () => ({
                control: placeGate() === "mobile_app" ? "gate.mobile_app.skip" : "skip",
            }),
        },
    };

    /** Signing a phone in to a Happy Cloud server, from its mobile app gate or Settings › Devices. */
    const PHONE_PAIRING_SPEC: StoreSpec<HappyAgentPhonePairingStore> = {
        sheet: (snapshot) =>
            snapshot.kind !== "idle" && placeGate() === undefined ? "pair_phone" : undefined,
        uses: {
            pairingEnsure: () => ({
                control: placeGate() === "mobile_app" ? "gate.mobile_app.pair" : "phone.pair",
            }),
            pairingRetry: () => ({ control: "retry" }),
            emojiMatchConfirm: () => ({ control: "pair.emoji_match" }),
            emojiMismatchReport: () => ({ control: "pair.emoji_mismatch" }),
        },
    };

    /** This computer's own setup: Setup, the Windows sandbox, Subscriptions and the phone. */
    const LOCAL_SETUP_SPEC: StoreSpec<LocalOnboardingStore> = {
        sheet: (snapshot) =>
            snapshot.accountAdd === undefined
                ? undefined
                : snapshot.accountAdd.signIn
                  ? "provider_sign_in"
                  : "provider_add",
        uses: {
            connectRetry: () => ({ control: "retry" }),
            chiefOfStaffSetup: () => ({ control: "retry" }),
            agentUpdate: () => ({ control: "setup.install" }),
            assistantsContinue: () => ({ control: "continue" }),
            assistantSignIn: (_snapshot, id) => ({
                control: "subscriptions.sign_in",
                ...provider(analyticsProviderKind(id) ?? undefined),
                config: "assistant_sign_in",
                limitMs: 10 * 60_000,
                ended: (next) => {
                    const cli = next.providerClis?.get(id);
                    if (cli?.signedIn === "signed_in") return CONFIG_OK;
                    if (cli?.operation?.status === "failed")
                        return { result: "failed", error_code: "unknown" };
                    return cli?.operation === undefined ? { result: "cancelled" } : undefined;
                },
            }),
            assistantInstall: (_snapshot, id) => ({
                control: "subscriptions.install",
                ...provider(analyticsProviderKind(id) ?? undefined),
            }),
            assistantConnectCancel: () => ({ control: "cancel" }),
            claudeSetupTokenSave: () => ({
                control: "save",
                ...provider("claude"),
                config: "provider_connect",
                ended: (next) =>
                    next.claudeToken?.phase === "saved"
                        ? CONFIG_OK
                        : next.claudeToken?.phase === "failed"
                          ? { result: "failed", error_code: "invalid_credential" }
                          : undefined,
            }),
            accountKeyAdd: (_snapshot, type) => localAccountUse(type, "provider.connect"),
            accountBedrockAdd: () => localAccountUse("bedrock", "provider.connect"),
            accountSignInAdd: (_snapshot, type) => localAccountUse(type, "provider.sign_in"),
            accountTokenAdd: () => localAccountUse("claude", "provider.connect"),
            accountAddClose: () => ({ control: "close" }),
            sandboxSetup: () => ({ control: "sandbox.enable" }),
            sandboxSkip: () => ({ control: "skip" }),
            happyMobileConnect: () => ({ control: "get_app.pair" }),
            happyMobileSkip: () => ({ control: "skip" }),
        },
    };
    /** An account added on Subscriptions: its vendor, and how its dialog ends. */
    function localAccountUse(
        type: string,
        control: "provider.connect" | "provider.sign_in",
    ): StoreUse<LocalOnboardingStore> {
        const kind = analyticsProviderKind(type) ?? undefined;
        return {
            control,
            ...provider(kind),
            config: control === "provider.sign_in" ? "provider_sign_in" : "provider_connect",
            limitMs: 10 * 60_000,
            ended: (next) => {
                const add = next.accountAdd;
                if (add === undefined) return { result: "cancelled" };
                if (add.phase === "failed") return { result: "failed", error_code: "unknown" };
                return add.phase === "done" ? CONFIG_OK : undefined;
            },
        };
    }

    /** Happy Cloud's screens: signing in, the account's servers, and making one. */
    const CLOUD_CONNECT_SPEC: StoreSpec<DesktopCloudConnectStore> = {
        uses: {
            connectCancel: (view) => {
                if (view === undefined) return undefined;
                if (view.kind !== "chat") return { control: "close", leave: "close" };
                return { control: "close", chatWide: true, ...chatLeave("close") };
            },
            connectRestart: (view) =>
                view?.kind === "chat"
                    ? { control: "confirm", chatWide: true, ...chatLeave("signed_out") }
                    : undefined,
            chatBack: (view) =>
                view?.kind === "chat" && view.back
                    ? { control: "back", chatWide: true, ...chatLeave("back") }
                    : undefined,
            chatConnectRetry: (view) =>
                view?.kind === "chat" && view.connectionFailed ? { control: "retry" } : undefined,
            connectConfirm: () => ({ control: "retry" }),
            accountsOpen: () => ({ control: "sign_in.other_account" }),
            accountAdd: () => ({ control: "account.add" }),
            accountServerOpen: () => ({ control: "servers.open" }),
            accountCreate: () => ({ control: "servers.create" }),
            accountRetry: () => ({ control: "retry" }),
            accountSignOut: () => ({ control: "account.sign_out" }),
            signInStart: (_snapshot, method) => ({ control: CLOUD_SIGN_INS[method] }),
            serverPick: () => ({ control: "servers.open" }),
            replacementAnswer: (_snapshot, replace) => ({
                control: replace ? "confirm" : "cancel",
            }),
            serversRetry: () => ({ control: "retry" }),
            createOpen: () => ({ control: "servers.create" }),
            serverCreate: () => ({ control: "create_server.create" }),
            testSignIn: () => ({ control: "sign_in.test_account" }),
            emailOpen: () => ({ control: "sign_in.email" }),
            emailCodeSend: () => ({ control: "email.send_code" }),
            emailCodeVerify: () => ({ control: "email_code.verify" }),
            emailCodeResend: () => ({ control: "email_code.resend" }),
            emailChangeOpen: () => ({ control: "email_code.change_email" }),
        },
    };
    /** An invitation's own screen. */
    const INVITE_SPEC: StoreSpec<HappyCloudInviteStore> = {
        uses: {
            inviteJoin: () => ({ control: "invite.accept" }),
            inviteSignIn: () => ({ control: "sign_in.open_browser" }),
            inviteSignInCancel: () => ({ control: "cancel" }),
            inviteAccountSwitch: () => ({ control: "invite.switch_account" }),
            inviteRetry: () => ({ control: "retry" }),
            inviteServerOpen: () => ({ control: "open" }),
            inviteClose: () => ({ control: "close", leave: "close" }),
        },
    };
    /** A way on the welcome was just chosen, which closes the "+"'s ways: no leaving. */
    let wayJustChosen = false;
    /** Happy Cloud's screen on show, once `screensFollow` says. */
    let cloudShown = (): CloudConnectView | undefined => undefined;
    const WAYS_SPEC: StoreSpec<DesktopWaysStore> = {
        uses: {
            waysClose: (snapshot) => {
                // Happy Cloud's screen in the ways' place is closed, and left, as itself.
                if (!snapshot.open || wayJustChosen || cloudShown()) return undefined;
                return { control: "close", leave: "close" };
            },
        },
    };

    /** Each store wrapped once, so every surface shares one. */
    const configObserved = new WeakMap<object, object>();
    const observedOnce = <S extends object>(store: S, observe: (store: S) => S): S => {
        const known = configObserved.get(store);
        if (known) return known as S;
        const wrapped = observe(store);
        configObserved.set(store, wrapped);
        return wrapped;
    };
    const chatObserve = (store: HappyCloudOnboardingChatStore): HappyCloudOnboardingChatStore =>
        observedOnce(store, (chat) => storeObserve(chat, CHAT_SPEC));
    const thisComputerObserve = (store: HappyAgentThisComputerStore): HappyAgentThisComputerStore =>
        observedOnce(store, (computer) => ({
            ...computer,
            discovery: storeObserve(computer.discovery, DISCOVERY_SPEC),
        }));
    const configStoreObserve = <K extends keyof DesktopConfigStores>(
        kind: K,
        store: DesktopConfigStores[K],
    ): DesktopConfigStores[K] => {
        const known = configObserved.get(store);
        if (known) return known as DesktopConfigStores[K];
        const wrapped = storeObserve(store, CONFIG_SPECS[kind] as StoreSpec<typeof store>);
        configObserved.set(store, wrapped);
        return wrapped;
    };

    /**
     * One walk through a Happy Cloud server's setup on this device, in memory
     * only (the catalog's `definitions.walk`): it begins when this window
     * shows the connection a gate, and ends with `onboarding_completed`, the
     * connection going, or analytics being turned off.
     */
    interface CloudWalk {
        /** When the walk's first gate came on screen here; undefined until it begins. */
        startedAt?: number;
        /** The gate on screen, and whether it was blocked when last seen. */
        shown?: { gate: HappyAgentOnboardingGate; blocked: boolean };
        /** The gate whose arrival was said; a sheet closing over it says it again. */
        said?: string;
        /** Each gate's latest arrival on screen. */
        arrivals: Map<string, number>;
        /** Gates finished before the walk began, and those completed since. */
        settled: Set<string>;
        /** An organization gate was on screen during the walk. */
        organization: boolean;
        /** The providers signed in on the inference gate as the walk began. */
        providersBefore: ReadonlySet<string>;
        flow?: HappyAgentOnboardingFlow;
        /** The invites the flow had made when last seen. */
        invites?: { readonly sent: ReadonlySet<string>; readonly link?: string };
        /** Rechecks the gate on screen, while the setup is subscribed. */
        check?: () => void;
        /** The server's own onboarding chat while it stands in its setup's place, likewise. */
        chat?: () => HappyCloudOnboardingChatStore | undefined;
    }
    const walkReset = (walk: CloudWalk): void => {
        delete walk.startedAt;
        delete walk.shown;
        delete walk.said;
        walk.arrivals = new Map();
        walk.settled = new Set();
        walk.organization = false;
        walk.providersBefore = new Set();
    };
    const walks = new Map<string, CloudWalk>();
    offResets.add(() => {
        for (const walk of walks.values()) {
            walkReset(walk);
            delete walk.flow;
            delete walk.invites;
        }
    });
    const walkOf = (happyAgentId: string): CloudWalk => {
        let walk = walks.get(happyAgentId);
        if (!walk) {
            walk = {
                arrivals: new Map(),
                settled: new Set(),
                organization: false,
                providersBefore: new Set(),
            };
            walks.set(happyAgentId, walk);
        }
        return walk;
    };
    /** Whether a server's setup gate covers the window for this account. */
    const gateCovers = (happyAgentId: string): boolean =>
        walks.get(happyAgentId)?.shown !== undefined;
    baseForgets.add(() => {
        for (const walk of walks.values()) delete walk.said;
    });
    /** A gate on screen was left unfinished: `how`, and whether its walk ended with it. */
    const gateLeave = (
        happyAgentId: string,
        walk: CloudWalk,
        gate: HappyAgentOnboardingGate,
        how: AnalyticsLeaving,
        walkEnded: boolean,
    ): void => {
        const arrived = walk.arrivals.get(gate.id);
        if (arrived === undefined || walk.said !== gate.id) return;
        track(happyAgentId, "onboarding_left", {
            gate: ONBOARDING_GATES[gate.kind],
            part: gatePart(gate),
            how,
            duration: analyticsDuration(Date.now() - arrived),
            is_walk_ended: walkEnded,
        });
    };
    /** Rechecks every walk as the account on screen changes; a connection gone ends its walk. */
    const walksCheck = (): void => {
        const ids = new Set(options.happyAgents.get().happyAgents.map((item) => item.id));
        for (const [id, walk] of walks) {
            if (!ids.has(id)) {
                // Its account was signed out of or removed while a gate showed.
                if (walk.shown && reporting())
                    gateLeave(id, walk, walk.shown.gate, "signed_out", true);
                walkReset(walk);
            }
            walk.check?.();
        }
    };
    const cloudObserveOf = (happyAgentId: string): HappyAgentCloudObserve => {
        const invitesObserve = (walk: CloudWalk, snapshot: HappyAgentOnboardingSnapshot): void => {
            const sent = new Set(snapshot.invites.sent.map((invite) => invite.id));
            const link = snapshot.invites.link;
            const seen = walk.invites;
            walk.invites = { sent, ...(link === undefined ? {} : { link }) };
            if (!seen) return;
            for (const id of sent)
                if (!seen.sent.has(id))
                    track(happyAgentId, "invite_created", {
                        method: "email",
                        role: "member",
                        surface: "onboarding",
                    });
            if (link !== undefined && link !== seen.link)
                track(happyAgentId, "invite_created", {
                    method: "link",
                    role: "member",
                    surface: "onboarding",
                });
        };
        /**
         * The catalog's three gate states, each kept apart: viewed once per
         * arrival, blocked on each turn from passable to blocked while shown,
         * and completed once per walk when the server takes a gate that was
         * not finished as the walk began.
         */
        const gateObserve = (walk: CloudWalk, snapshot: HappyAgentOnboardingSnapshot): void => {
            const flow = snapshot.flow;
            if (flow) walk.flow = flow;
            const gate =
                flow !== undefined &&
                happyAgentOnboardingCovers(snapshot) &&
                activeId() === happyAgentId &&
                // The chat covers its server's gates, and asks for them itself.
                cloudShown()?.kind !== "chat" &&
                walk.chat?.() === undefined
                    ? flow.current
                    : undefined;
            const now = Date.now();
            if (gate && flow && walk.startedAt === undefined) {
                walk.startedAt = now;
                walk.settled = new Set(
                    flow.gates
                        .filter((entry) => entry.status === "done" || entry.status === "skipped")
                        .map((entry) => entry.id),
                );
                const inference = flow.gates.find((entry) => entry.kind === "inference");
                walk.providersBefore = new Set(
                    inference?.kind === "inference" ? inference.signedIn : undefined,
                );
            }
            if (walk.startedAt !== undefined && flow)
                for (const entry of flow.gates) {
                    const outcome = entry.status;
                    if ((outcome !== "done" && outcome !== "skipped") || walk.settled.has(entry.id))
                        continue;
                    walk.settled.add(entry.id);
                    const arrived = walk.arrivals.get(entry.id);
                    // Finished somewhere this device never showed it.
                    if (arrived === undefined) continue;
                    // The inference gate's provider: one signed in during the walk.
                    const connected =
                        outcome === "done" && entry.kind === "inference"
                            ? entry.signedIn?.find((id) => !walk.providersBefore.has(id))
                            : undefined;
                    const providerKind = analyticsProviderKind(connected);
                    track(happyAgentId, "onboarding_gate_completed", {
                        gate: ONBOARDING_GATES[entry.kind],
                        part: gatePart(entry),
                        outcome,
                        duration: analyticsDuration(now - arrived),
                        ...(providerKind ? { provider_kind: providerKind } : {}),
                    });
                    // A first profile save makes the reader's user on the server.
                    if (entry.kind === "profile") {
                        viewers.delete(happyAgentId);
                        viewerRead(happyAgentId);
                    }
                }
            const left = walk.shown?.gate;
            if (gate?.id !== left?.id) {
                if (left) {
                    // Passed, done or skipped, is going on; anything else is leaving.
                    const status = flow?.gates.find((entry) => entry.id === left.id)?.status;
                    const order = flow?.gates.map((entry) => entry.id) ?? [];
                    if (status !== "done" && status !== "skipped") {
                        if (activeId() !== happyAgentId)
                            gateLeave(happyAgentId, walk, left, "account_switched", false);
                        else if (
                            gate &&
                            order.indexOf(gate.id) !== -1 &&
                            order.indexOf(gate.id) < order.indexOf(left.id)
                        )
                            gateLeave(happyAgentId, walk, left, "back", false);
                    }
                }
                walk.shown = gate ? { gate, blocked: false } : undefined;
                delete walk.said;
            }
            if (gate && walk.said !== gate.id && sheets.length === 0) {
                walk.said = gate.id;
                walk.arrivals.set(gate.id, now);
                if (gate.scope === "server") walk.organization = true;
                const kind = ONBOARDING_GATES[gate.kind];
                track(happyAgentId, "onboarding_gate_viewed", {
                    gate: kind,
                    part: gatePart(gate),
                    requirement: gate.requirement,
                    previous_screen: placeArrive(`gate_${kind}`, happyAgentId),
                });
            }
            const shown = walk.shown;
            if (gate && shown) {
                // The same gate in a new state is not a new arrival.
                shown.gate = gate;
                const stance = happyAgentOnboardingGateStance(gate);
                if (stance !== "act" && !shown.blocked)
                    track(happyAgentId, "onboarding_gate_blocked", {
                        gate: ONBOARDING_GATES[gate.kind],
                        reason: GATE_BLOCKS[stance],
                    });
                shown.blocked = stance !== "act";
            }
            screenCheck();
        };
        return {
            onboarding(store) {
                const walk = walkOf(happyAgentId);
                const observe = (): void => {
                    if (!reporting()) return;
                    const snapshot = store.get();
                    invitesObserve(walk, snapshot);
                    gateObserve(walk, snapshot);
                };
                // As the setup's own boundary decides it.
                const chat = (): HappyCloudOnboardingChatStore | undefined => {
                    const snapshot = store.get();
                    return happyAgentOnboardingCovers(snapshot) &&
                        (snapshot.state?.chat?.status === "open" || snapshot.chatLanding)
                        ? store.onboardingChat()
                        : undefined;
                };
                const computer = storeObserve(store.computer, gateComputerSpec(store.computer));
                let subscribers = 0;
                const observed: HappyAgentOnboardingStore = {
                    ...store,
                    subscribe(listener) {
                        subscribers += 1;
                        walk.check = observe;
                        walk.chat = chat;
                        const unsubscribe = store.subscribe(() => {
                            observe();
                            listener();
                        });
                        observe();
                        let released = false;
                        return () => {
                            if (released) return;
                            released = true;
                            unsubscribe();
                            subscribers -= 1;
                            if (subscribers > 0 || walk.check !== observe) return;
                            delete walk.check;
                            delete walk.chat;
                        };
                    },
                };
                return storeObserve(
                    {
                        ...observed,
                        onboardingChat: () => {
                            const shown = store.onboardingChat();
                            return shown && chatObserve(shown);
                        },
                        computer: {
                            ...computer,
                            get thisComputer() {
                                const own = store.computer.thisComputer;
                                return own && thisComputerObserve(own);
                            },
                        },
                        mobile: storeObserve(store.mobile, MOBILE_STEP_SPEC),
                        ...(store.phonePairing
                            ? { phonePairing: storeObserve(store.phonePairing, PHONE_PAIRING_SPEC) }
                            : {}),
                    },
                    GATE_SPEC,
                );
            },
            onboardingCompleted({ landing, first }) {
                if (!reporting()) return;
                const walk = walkOf(happyAgentId);
                // A completion ends a walk this device showed, or the
                // reader's onboarding even with no gate shown here; one a
                // finished reader sends again on a start is neither.
                if (walk.startedAt === undefined && !first) return;
                // A server made in the onboarding chat says whose face it showed.
                const interviewAvatar = desktopCloudOnboardingChatCompleted(happyAgentId)?.avatar;
                track(happyAgentId, "onboarding_completed", {
                    part: walk.organization ? "organization" : "person",
                    ...(interviewAvatar ? { interview_avatar: interviewAvatar } : {}),
                    // Read from the answer alone: the reader's own Chief of Staff, or home.
                    lands_on: landing ? "chief_of_staff" : "home",
                    ...(walk.startedAt === undefined
                        ? {}
                        : { duration: analyticsDuration(Date.now() - walk.startedAt) }),
                });
                walkReset(walk);
                viewers.delete(happyAgentId);
                viewerRead(happyAgentId);
            },
            onboardingChatActivity: (activity) => chatActivity(happyAgentId, activity),
            members(store) {
                let noticeId: string | undefined;
                const observe = (): void => {
                    if (!reporting()) return;
                    const notice = store.get().inviteNotice;
                    const created =
                        notice?.type === "link" || notice?.type === "email" ? notice : undefined;
                    if (created && created.id !== noticeId)
                        track(happyAgentId, "invite_created", {
                            method: created.type,
                            role: created.grant.owner ? "owner" : "member",
                            surface: "settings",
                        });
                    noticeId = created?.id;
                };
                return configStoreObserve("members", {
                    ...store,
                    subscribe(listener) {
                        return store.subscribe(() => {
                            observe();
                            listener();
                        });
                    },
                });
            },
            viewerSource(read) {
                viewerSources.set(happyAgentId, { read });
                viewers.delete(happyAgentId);
                viewersRead();
            },
        };
    };

    const signInLost = (loss: DesktopSignInLoss): void => {
        if (!reporting() || Date.now() - loss.time > SIGN_IN_LOSS_FRESH_MS) return;
        const entry = options.happyAgents
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === loss.connectionId);
        track(entry?.id ?? HAPPY_CLOUD_SERVERLESS, "sign_in_lost", {
            reason: loss.reason,
            http_status: loss.status,
            error_code:
                loss.error === null
                    ? null
                    : (ANALYTICS_SIGN_IN_LOSS_CODES.find((code) => code === loss.error) ?? "other"),
            recent_count: loss.recentCount,
            shell_version: analyticsVersion(loss.shellVersion),
        });
    };
    let signInLossesStop = (): void => undefined;

    /** What follows the screen on top, until `dispose`. */
    let screensStop = (): void => undefined;

    /** What follows which screen is on top, once `screensFollow` starts it. */
    let screenCheck = (): void => undefined;
    /** What follows which signup chat is on screen, likewise. */
    let chatCheck = (): void => undefined;
    /**
     * Whether this computer's setup is the screen on top; until
     * `screensFollow` says otherwise, whenever setup has a step to show.
     */
    let localSetupOnTop = (): boolean => true;
    /** Tells setup's observer the screen on top may have changed. */
    let localStepCheck = (): void => undefined;
    /**
     * Events about a server made or joined, each waiting for its connection's
     * server ID; after `DESTINATION_WAIT_MS`, or as the window goes, one
     * still unknown goes as Happy Cloud with no server.
     */
    interface DestinationPending {
        readonly connectionId: string;
        readonly send: (subject: AnalyticsSubject, trackOptions?: AnalyticsTrackOptions) => void;
        readonly timer: ReturnType<typeof setTimeout>;
    }
    const destinations = new Set<DestinationPending>();
    const destinationSend = (
        pending: DestinationPending,
        subject: AnalyticsSubject,
        trackOptions?: AnalyticsTrackOptions,
    ): void => {
        destinations.delete(pending);
        clearTimeout(pending.timer);
        pending.send(subject, trackOptions);
    };
    /** Whether a connection's server ID is read, so its events can name it. */
    const destinationKnown = (connectionId: string): boolean =>
        analyticsAccountProperties(
            desktopAnalyticsAccountOf(
                options.happyAgents.get().happyAgents.find((item) => item.id === connectionId),
                undefined,
            ),
        ).connection_hash !== null;
    const destinationsCheck = (): void => {
        for (const pending of destinations)
            if (destinationKnown(pending.connectionId))
                destinationSend(pending, pending.connectionId);
    };
    const destinationAwait = (connectionId: string, send: DestinationPending["send"]): void => {
        if (!reporting()) return;
        const pending: DestinationPending = {
            connectionId,
            send,
            timer: setTimeout(
                () => destinationSend(pending, HAPPY_CLOUD_SERVERLESS),
                DESTINATION_WAIT_MS,
            ),
        };
        destinations.add(pending);
        destinationsCheck();
    };
    closers.add(() => {
        for (const pending of destinations)
            destinationSend(pending, HAPPY_CLOUD_SERVERLESS, { beacon: true });
    });
    offResets.add(() => {
        for (const pending of destinations) clearTimeout(pending.timer);
        destinations.clear();
        switchFinish();
    });

    let switchAsked:
        | {
              from: string | undefined;
              to: string;
              timer: ReturnType<typeof setTimeout>;
              end: ((ending: ConfigEnding) => void) | undefined;
          }
        | undefined;
    function switchFinish(ending?: ConfigEnding): void {
        const asked = switchAsked;
        if (!asked) return;
        switchAsked = undefined;
        clearTimeout(asked.timer);
        if (ending) asked.end?.(ending);
    }
    const switchCheck = (): void => {
        const asked = switchAsked;
        if (!asked || onScreenId() !== asked.to) return;
        switchFinish(CONFIG_OK);
        // The event is the account switched to's.
        track(asked.to, "account_switched", {
            from_kind: accountKindOf(asked.from),
            to_kind: accountKindOf(asked.to),
        });
    };
    const directoryChanged = (): void => {
        switchCheck();
        destinationsCheck();
        connectionCheck();
        conversationFollow();
        viewersRead();
        // First, so leaving a chat is said before what took its place.
        chatCheck();
        walksCheck();
        screenCheck();
    };
    const directoryUnsubscribe = options.happyAgents.subscribe(directoryChanged);
    /** What else counts an error once the window comes to the front. */
    const foregroundChecks = new Set<() => void>();
    const windowChanged = (): void => {
        directoryChanged();
        flagsAsk();
        for (const check of foregroundChecks) check();
    };
    if (typeof document !== "undefined")
        document.addEventListener("visibilitychange", windowChanged);
    window.addEventListener("focus", windowChanged);
    directoryChanged();

    // Only the window knows the card key. Count impressions across virtualized
    // remounts, without persisting keys or handing them to the event client.
    const cards = new Map<string, Set<number>>();
    const optionProperties = (option: SetupOption): AnalyticsEvents["setup_option_shown"] => ({
        setup_kind: option.kind,
        option_kind: option.action,
        position: (["first", "second", "third", "fourth"] as const)[option.index] ?? "later",
    });
    const shown = (key: string, option: SetupOption) => {
        let seen = cards.get(key);
        if (!seen) {
            if (cards.size >= 512) cards.delete(cards.keys().next().value!);
            seen = new Set();
            cards.set(key, seen);
            track(onScreenId(), "setup_card_shown", { setup_kind: option.kind });
        }
        if (seen.has(option.index)) return;
        seen.add(option.index);
        track(onScreenId(), "setup_option_shown", optionProperties(option));
    };
    const observing = new Set<() => void>();
    const setupStop = () => {
        for (const stop of observing) stop();
        cards.clear();
    };
    offResets.add(setupStop);
    const setup: SetupActivity = {
        optionObserve(key, option, button) {
            if (
                !reporting() ||
                cards.get(key)?.has(option.index) ||
                typeof IntersectionObserver === "undefined"
            )
                return () => undefined;
            let visible = false;
            const check = () => {
                if (
                    !visible ||
                    !windowFocused() ||
                    !button.isConnected ||
                    button.disabled ||
                    !reporting()
                )
                    return;
                stop();
                shown(key, option);
            };
            const observer = new IntersectionObserver(
                (entries) => {
                    if (!observing.has(stop)) return;
                    const entry = entries.at(-1);
                    visible = !!entry?.isIntersecting && entry.intersectionRatio > 0;
                    check();
                },
                { threshold: 0.01 },
            );
            const stop = () => {
                observer.disconnect();
                foregroundChecks.delete(check);
                observing.delete(stop);
            };
            observing.add(stop);
            foregroundChecks.add(check);
            observer.observe(button);
            return stop;
        },
        optionClicked(key, option) {
            if (!reporting() || !windowFocused()) return;
            // A quick press can beat the first intersection callback.
            shown(key, option);
            track(onScreenId(), "setup_option_clicked", optionProperties(option));
        },
        plugin(step) {
            if (reporting()) track(onScreenId(), "setup_step", { setup_kind: "plugin", step });
        },
        secretStarted() {
            const generation = consentGeneration;
            const subject = onScreenId();
            let opened = false;
            return (step) => {
                if (!reporting() || generation !== consentGeneration) return;
                if (step === "form_opened" || step === "open_failed") {
                    if (opened) return;
                    opened = true;
                }
                track(subject, "setup_step", { setup_kind: "secret", step });
            };
        },
    };

    let appOpenedCancel = (): void => undefined;
    /** Whether the local Happy Agent's protocol is one this window cannot use. */
    const localProtocolMismatch = (): boolean =>
        options.happyAgents.get().happyAgents.find((item) => item.id === LOCAL_HAPPY_AGENT_ID)
            ?.protocolMismatch !== undefined;

    const pairingReport =
        (happyAgentId: string): MobilePairingReport =>
        (event, properties) =>
            track(happyAgentId, event, properties);

    /**
     * The Settings switch, as Settings uses it. Turning analytics on is told
     * once it is on, from the page arrived at again; turning it off says
     * nothing, since it deletes everything at once.
     */
    const preferenceObserved: UsageAnalyticsStore = {
        ...preference,
        usageAnalyticsUpdate(enabled) {
            const before = preference.get().usageAnalyticsEnabled;
            preference.usageAnalyticsUpdate(enabled);
            if (!enabled || before || !reporting()) return;
            for (const forget of baseForgets) forget();
            walksCheck();
            screenCheck();
            controlUse("setting.analytics", { is_on: true });
            configBegin("analytics_enable")?.(
                preference.get().usageAnalyticsSaveFailed
                    ? { result: "failed", error_code: "storage_failed" }
                    : CONFIG_OK,
            );
        },
    };

    return {
        preference: preferenceObserved,
        setup,
        flags: flags.flags,
        configObserve: { store: configStoreObserve },
        windowObserve: (kind, store) => {
            const known = configObserved.get(store);
            if (known) return known as typeof store;
            const wrapped = storeObserve(store, WINDOW_SPECS[kind] as StoreSpec<typeof store>);
            configObserved.set(store, wrapped);
            return wrapped;
        },
        cloudConnectObserve: (store) => ({
            ...storeObserve(store, CLOUD_CONNECT_SPEC),
            chat() {
                const shown = store.chat();
                return shown && chatObserve(shown);
            },
        }),
        waysObserve: (store) => storeObserve(store, WAYS_SPEC),
        inviteObserve: (store) => storeObserve(store, INVITE_SPEC),
        agentBrokenObserve(store) {
            return {
                ...store,
                subscribe(listener) {
                    return store.subscribe(() => {
                        if (store.get().visible) outages.recoveryScreenShown();
                        listener();
                    });
                },
                restart() {
                    outages.restartRequested();
                    store.restart();
                },
            };
        },
        agentUpdateObserve(store) {
            /** The failure on the card was counted; cleared once the card stops failing. */
            let counted = false;
            const check = (): void => {
                const snapshot = store.get();
                const progress = snapshot?.progress;
                if (progress?.kind !== "failed" || snapshot?.revealed !== true) {
                    counted = false;
                    return;
                }
                if (counted || !windowFocused()) return;
                counted = true;
                // A restart that never came back is the one failure with a cause of its own.
                errorShown(
                    LOCAL_HAPPY_AGENT_ID,
                    "update",
                    progress.failedAt === "reconnecting" ? "timeout" : "unknown",
                );
            };
            let subscribers = 0;
            return {
                ...store,
                subscribe(listener) {
                    subscribers += 1;
                    foregroundChecks.add(check);
                    const unsubscribe = store.subscribe(() => {
                        check();
                        listener();
                    });
                    let released = false;
                    return () => {
                        if (released) return;
                        released = true;
                        unsubscribe();
                        subscribers -= 1;
                        if (subscribers === 0) foregroundChecks.delete(check);
                    };
                },
            };
        },
        mobilePairingObserve: (happyAgentId, methods) =>
            mobilePairingObserveCreate(methods, pairingReport(happyAgentId)),
        mobilePairingMethodSelected: (output) =>
            mobilePairingMethodReport(
                output,
                // A device-wide choice, reported on the Happy Agent the window is using.
                pairingReport(options.happyAgents.get().activeHappyAgentId ?? LOCAL_HAPPY_AGENT_ID),
            ),
        appOpened() {
            crashesFollow();
            // Reported on the account on screen, once its version and
            // instance are known: a launch reported before the first
            // connection could only ever say it did not know which agent it ran.
            let sent = false;
            let timeout: ReturnType<typeof setTimeout> | undefined;
            let unsubscribe = (): void => undefined;
            const stop = (): void => {
                clearTimeout(timeout);
                unsubscribe();
                closers.delete(close);
            };
            const send = (trackOptions?: AnalyticsTrackOptions): void => {
                if (sent) return;
                sent = true;
                stop();
                track(onScreenId(), "app_opened", { is_cold_start: true }, trackOptions);
            };
            const close = (): void => send({ beacon: true });
            const versionWait = (): void => {
                // The start page is no account, so there is nothing to wait for.
                const id = onScreenId();
                if (id === undefined) return send();
                const entry = options.happyAgents.get().happyAgents.find((item) => item.id === id);
                // Its instance gives the account's identity; both come with health.
                if (entry?.version !== undefined && entry.instanceId !== undefined) send();
            };
            appOpenedCancel = stop;
            closers.add(close);
            timeout = setTimeout(() => send(), APP_OPENED_VERSION_WAIT_MS);
            unsubscribe = options.happyAgents.subscribe(versionWait);
            if (sent) unsubscribe();
            else versionWait();
        },
        cloudNetworkEvent(id, event) {
            if (
                !reporting() ||
                !options.happyAgents
                    .get()
                    .happyAgents.some((entry) => entry.id === id && entry.happyCloud === true)
            )
                return;
            switch (event.type) {
                case "deliveryChanged":
                    return track(id, "cloud_delivery_changed", {
                        outcome: event.outcome,
                        duration: analyticsDuration(event.durationMs),
                    });
                case "recoveryCompleted":
                    return track(id, "cloud_recovery_completed", {
                        duration: analyticsDuration(event.durationMs),
                    });
                case "syncFailed":
                    return track(id, "cloud_sync_failed", { surface: event.surface });
            }
        },
        activity(happyAgentId, activity) {
            switch (activity.kind) {
                case "conversationCreated":
                    track(happyAgentId, "conversation_created", {
                        source: activity.source,
                        ...modelOf(activity.model),
                    });
                    return;
                case "messageSent":
                    track(happyAgentId, "message_sent", {
                        target: activity.target,
                        session_client: "happy_agent",
                        bot_system_key:
                            activity.botSystemKey === "chief_of_staff" ? "chief_of_staff" : null,
                        task_depth: activity.taskDepth,
                        source: activity.source,
                        has_attachment: activity.hasAttachment,
                        is_steering: activity.steering,
                        ...modelOf(activity.model),
                    });
                    return;
                case "projectAdded":
                    track(happyAgentId, "project_added", {
                        source: activity.source,
                        ...outcomeOf(activity.result),
                    });
                    return;
                case "workspaceCreated":
                    track(happyAgentId, "workspace_created", outcomeOf(activity.result));
                    return;
                case "taskCreated":
                    track(happyAgentId, "task_created", {
                        source: activity.source,
                        ...outcomeOf(activity.result),
                    });
                    return;
                case "failureActionClicked":
                    track(happyAgentId, "chat_failure_action_clicked", {
                        kind: analyticsFailureKind(activity.failure),
                        action: FAILURE_ACTIONS[activity.action],
                    });
                    return;
                case "botCreated":
                    track(happyAgentId, "bot_created", {
                        source: activity.source,
                        ...outcomeOf(activity.result),
                    });
                    return;
                case "conversationEntriesSeen":
                    onScreen = {
                        happyAgentId,
                        conversationId: activity.conversationId,
                        viewer: activity.viewer,
                        entryIds: activity.entryIds,
                    };
                    followed?.check();
                    return;
            }
        },
        onboardingObserve(store, welcome) {
            /** One pass through Setup in this window, from its first showing to its end. */
            let setup:
                | {
                      readonly startedAt: number;
                      failure?: AnalyticsSetupErrorCode;
                      /** Where the download stopped, kept only beside a `download_failed`. */
                      download?: AnalyticsSetupDownloadFailure;
                  }
                | undefined;
            const setupEnd = (
                outcome:
                    | { readonly result: "ok" }
                    | ({
                          readonly result: "failed";
                          readonly error_code: AnalyticsSetupErrorCode;
                      } & Partial<AnalyticsSetupDownloadFailure>),
                trackOptions?: AnalyticsTrackOptions,
            ): void => {
                if (!setup) return;
                const duration = analyticsDuration(performance.now() - setup.startedAt);
                setup = undefined;
                track(
                    LOCAL_HAPPY_AGENT_ID,
                    "onboarding_setup_result",
                    { ...outcome, duration },
                    trackOptions,
                );
            };
            const setupClose = (): void =>
                // Setup retries on its own and never gives up, so a pass that
                // is still running when the window goes is reported here, with
                // the last failure it met if it met one.
                setupEnd(
                    {
                        result: "failed",
                        error_code: setup?.failure ?? "closed_during_setup",
                        ...(setup?.failure === "download_failed" && setup.download
                            ? setup.download
                            : {}),
                    },
                    { beacon: true },
                );
            closers.add(setupClose);
            let step: ReturnType<typeof stepOf> | undefined;
            /** The step on top was said for this arrival; a sheet closing over it says it again. */
            let stepSaid = false;
            baseForgets.add(() => {
                stepSaid = false;
            });
            // Each assistant's status as last sent in this pass through
            // Subscriptions: a check that settles, then each change after it.
            const assistantsSent = new Map<
                AnalyticsEvents["onboarding_assistant_status"]["assistant"],
                AnalyticsAssistantStatus
            >();
            let mobile: string | undefined;
            let stage: string | undefined;
            // While analytics is off nothing is followed, and what was is
            // forgotten, so turning it back on reports only what it then sees.
            offResets.add(() => {
                setup = undefined;
                step = undefined;
                stepSaid = false;
                assistantsSent.clear();
                mobile = undefined;
                stage = undefined;
            });
            const assistantReport = (
                assistant: AnalyticsEvents["onboarding_assistant_status"]["assistant"],
                status: AnalyticsAssistantStatus | undefined,
                pathRefreshed: boolean,
            ): void => {
                // Still being checked says nothing yet.
                if (status === undefined || assistantsSent.get(assistant) === status) return;
                assistantsSent.set(assistant, status);
                track(LOCAL_HAPPY_AGENT_ID, "onboarding_assistant_status", {
                    assistant,
                    status,
                    path_refreshed: pathRefreshed,
                });
            };
            /**
             * The step on top, once per arrival, and on Subscriptions each
             * assistant's settled status; leaving setup's screen ends both.
             */
            const stepCheck = (snapshot: LocalOnboardingViewSnapshot): void => {
                const view = localOnboardingView(snapshot);
                if (
                    !snapshot.onboarding ||
                    !view ||
                    view.kind === "finishing" ||
                    !welcome.get().welcomeAcknowledged ||
                    !localSetupOnTop()
                ) {
                    step = undefined;
                    stepSaid = false;
                    assistantsSent.clear();
                    return;
                }
                const next = stepOf(localOnboardingStage(view));
                if (next !== step) {
                    step = next;
                    stepSaid = false;
                    assistantsSent.clear();
                }
                if (!stepSaid && sheets.length === 0) {
                    stepSaid = true;
                    track(LOCAL_HAPPY_AGENT_ID, "onboarding_step_viewed", {
                        step: next,
                        previous_screen: placeArrive(`step_${next}`, LOCAL_HAPPY_AGENT_ID),
                    });
                }
                if (view.kind === "provider-authentication") {
                    const found = snapshot.onboarding?.assistants ?? [];
                    for (const assistant of view.assistants) {
                        const status = assistantStatus(assistant.authentication);
                        assistantReport(
                            assistant.id,
                            status,
                            status !== "not_installed" &&
                                found.find((item) => item.id === assistant.id)?.pathRefreshed ===
                                    true,
                        );
                    }
                    assistantReport("custom", assistantStatus(view.custom.authentication), false);
                }
            };
            localStepCheck = () => {
                if (reporting()) stepCheck(store.get());
            };
            const observe = (snapshot: LocalOnboardingViewSnapshot): void => {
                if (!reporting()) return;
                stepCheck(snapshot);
                const view = localOnboardingView(snapshot);
                if (view && view.kind !== "finishing" && welcome.get().welcomeAcknowledged) {
                    if (setupLive(snapshot, view)) setup ??= { startedAt: performance.now() };
                }
                if (setup) {
                    const failure = setupFailureOf(snapshot, localProtocolMismatch());
                    if (failure) {
                        // A retry clears the shell's error before the window's
                        // own failure, so a download failure seen again without
                        // its code keeps the one it had.
                        if (failure !== "download_failed") setup.download = undefined;
                        else if (setup.failure !== "download_failed")
                            setup.download = setupDownloadFailureOf(snapshot);
                        else setup.download = setupDownloadFailureOf(snapshot) ?? setup.download;
                        setup.failure = failure;
                    }
                    const stage = snapshot.onboarding?.stage;
                    // Setup ends when Happy Agent answers and setup moves on to
                    // what the machine has. Leaving local setup altogether is
                    // neither a success nor a failure of it.
                    if (stage === "inactive") setup = undefined;
                    else if (
                        stage === "complete" ||
                        (view !== undefined && localOnboardingStage(view) !== "setup")
                    )
                        setupEnd(
                            localProtocolMismatch()
                                ? { result: "failed", error_code: "version_mismatch" }
                                : { result: "ok" },
                        );
                }
                const mobileStatus = snapshot.happyMobile?.status;
                if (mobileStatus !== mobile) {
                    // Only a step this window saw end counts: a pairing or a
                    // skip remembered from an earlier launch is not news.
                    if (mobile !== undefined && mobile !== "checking") {
                        if (mobileStatus === "configured")
                            track(LOCAL_HAPPY_AGENT_ID, "onboarding_mobile", { action: "paired" });
                        if (mobileStatus === "skipped")
                            track(LOCAL_HAPPY_AGENT_ID, "onboarding_mobile", { action: "skipped" });
                    }
                    mobile = mobileStatus;
                }
                const nextStage = snapshot.onboarding?.stage;
                if (nextStage !== stage) {
                    if (nextStage === "complete" && stage !== undefined && stage !== "inactive")
                        track(LOCAL_HAPPY_AGENT_ID, "onboarding_completed", {});
                    stage = nextStage;
                }
            };
            return storeObserve(
                {
                    ...store,
                    subscribe(listener: () => void) {
                        const unsubscribe = store.subscribe(() => {
                            observe(store.get());
                            // Setup holding the window or leaving it changes the screen on top.
                            screenCheck();
                            listener();
                        });
                        observe(store.get());
                        return unsubscribe;
                    },
                },
                LOCAL_SETUP_SPEC,
            );
        },
        cloudObserve: cloudObserveOf,
        cloudConnectReport(report) {
            switch (report.kind) {
                case "signInStarted":
                case "signInCancelled":
                    // The Happy Cloud account's own, which is no server's.
                    track(
                        HAPPY_CLOUD_SERVERLESS,
                        report.kind === "signInStarted" ? "sign_in_started" : "sign_in_cancelled",
                        {
                            method: "happy_cloud",
                            surface: report.surface,
                            ...(report.provider ? { sign_in_provider: report.provider } : {}),
                        },
                    );
                    return;
                case "signInCompleted":
                    // The Happy Cloud account's own, which is no server's.
                    track(HAPPY_CLOUD_SERVERLESS, "sign_in_completed", {
                        method: "happy_cloud",
                        ...(report.newAccount === undefined
                            ? {}
                            : { is_new_account: report.newAccount }),
                        surface: report.surface,
                        ...(report.provider ? { sign_in_provider: report.provider } : {}),
                    });
                    return;
                case "signInFailed": {
                    const code = desktopSignInErrorCode(report.code);
                    if (code)
                        track(HAPPY_CLOUD_SERVERLESS, "sign_in_failed", {
                            method: "happy_cloud",
                            error_code: code,
                            ...(report.provider ? { sign_in_provider: report.provider } : {}),
                        });
                    return;
                }
                case "serverCreated": {
                    const duration = analyticsDuration(report.durationMs);
                    if (!report.result.ok) {
                        track(HAPPY_CLOUD_SERVERLESS, "cloud_server_created", {
                            result: "failed",
                            error_code: createErrorCode(report.result.code),
                            duration,
                        });
                        return;
                    }
                    destinationAwait(report.result.connectionId, (subject, trackOptions) =>
                        track(
                            subject,
                            "cloud_server_created",
                            { result: "ok", duration },
                            trackOptions,
                        ),
                    );
                    return;
                }
                case "serverJoined":
                    destinationAwait(report.connectionId, (subject, trackOptions) =>
                        track(subject, "cloud_server_joined", { via: "sign_in" }, trackOptions),
                    );
                    return;
                case "serverJoinFailed":
                    track(HAPPY_CLOUD_SERVERLESS, "cloud_server_join_failed", {
                        via: "sign_in",
                        error_code: joinErrorCode(report.code),
                    });
                    return;
                case "chat":
                    // The account's own flow, as its arrival is.
                    return chatActivity(HAPPY_CLOUD_SERVERLESS, report.activity);
            }
        },
        cloudInviteReport(report) {
            const surface = onScreenId() === undefined ? "first_launch" : "add_account";
            switch (report.kind) {
                case "signInStarted":
                case "signInCancelled":
                    track(
                        HAPPY_CLOUD_SERVERLESS,
                        report.kind === "signInStarted" ? "sign_in_started" : "sign_in_cancelled",
                        { method: "happy_cloud", surface },
                    );
                    return;
                case "signInCompleted":
                    // The flow listed no servers, so whether the account is new is not known.
                    track(HAPPY_CLOUD_SERVERLESS, "sign_in_completed", {
                        method: "happy_cloud",
                        surface,
                    });
                    return;
                case "signInFailed": {
                    const code = desktopSignInErrorCode(report.code);
                    if (code)
                        track(HAPPY_CLOUD_SERVERLESS, "sign_in_failed", {
                            method: "happy_cloud",
                            error_code: code,
                        });
                    return;
                }
                case "joined":
                    destinationAwait(report.connectionId, (subject, trackOptions) =>
                        track(subject, "cloud_server_joined", { via: "invite_link" }, trackOptions),
                    );
                    return;
                case "joinFailed":
                    track(HAPPY_CLOUD_SERVERLESS, "cloud_server_join_failed", {
                        via: "invite_link",
                        error_code: INVITE_JOIN_ERROR_CODES[report.reason],
                    });
                    return;
            }
        },
        cloudWaitlistReport(report) {
            const entry = options.happyAgents
                .get()
                .happyAgents.find((candidate) => candidate.remoteId === report.connectionId);
            if (!entry) return;
            const event =
                report.kind === "shown"
                    ? "cloud_waitlist_notice_shown"
                    : report.kind === "opened"
                      ? "cloud_waitlist_notice_opened"
                      : "cloud_waitlist_notice_dismissed";
            track(entry.id, event, {});
        },
        signInEnded(happyAgentId, result) {
            // Only a team server's: a Happy Cloud server's sign-in is the account's.
            if (accountKindOf(happyAgentId) !== "team_server") return;
            if (result.ok) {
                // Signing in again to a server this app already lists; whether
                // the person has a profile there is not read, so is_new_account
                // is left out.
                track(happyAgentId, "sign_in_completed", {
                    method: "team_server",
                    surface: "sign_in_again",
                });
                return;
            }
            const code = desktopSignInErrorCode(result.code);
            if (code)
                track(happyAgentId, "sign_in_failed", { method: "team_server", error_code: code });
        },
        signInLossesFollow(source) {
            if (!source) return;
            // Taken even while analytics is off, so none is reported once it is on again.
            const read = (): void =>
                void source.take().then(
                    (losses) => losses.forEach(signInLost),
                    () => undefined,
                );
            signInLossesStop = source.subscribe(read);
            read();
        },
        wayChosen(way, from) {
            controlUse(way === "happy_cloud" ? "welcome.happy_cloud" : "welcome.my_computer");
            // Choosing closes the "+"'s ways, which is going on rather than leaving.
            wayJustChosen = true;
            queueMicrotask(() => {
                wayJustChosen = false;
            });
            // The "+" stands over the account on screen; the window's own
            // welcome hides every account.
            track(from === "add" ? onScreenId() : undefined, "onboarding_way_chosen", {
                way,
                surface: from === "add" ? "add_account" : welcomeSurface(),
            });
        },
        accountSelected(happyAgentId) {
            const from = onScreenId();
            if (!reporting()) return;
            switchFinish({ result: "cancelled" });
            if (from === happyAgentId) return;
            track(from, "control_used", {
                screen: "account_switcher",
                control: "account.switch",
            });
            switchAsked = {
                from,
                to: happyAgentId,
                end: configBegin("account_switch"),
                timer: setTimeout(() => switchFinish(CONFIG_TIMEOUT), SWITCH_WAIT_MS),
            };
        },
        screensFollow(source) {
            screensStop();
            let followed:
                | { readonly history: ReturnType<DesktopScreensSource["history"]>; stop(): void }
                | undefined;
            /** What was last on top, so a notification that changed nothing counts nothing. */
            let arrival: string | undefined;
            const sentAt = new Map<AnalyticsScreen, number>();
            /** The step on the way in last on top, likewise. */
            let gettingIn: AnalyticsGettingInStep | undefined;
            const forget = (): void => {
                arrival = undefined;
                sentAt.clear();
                gettingIn = undefined;
            };
            /** Says the place under the sheets again once the last of them closes. */
            const rearrive = (): void => {
                arrival = undefined;
                gettingIn = undefined;
            };
            baseForgets.add(rearrive);
            /**
             * The way in, in the order it stands over the window: Happy Cloud's
             * screens, then the "+"'s welcome over the app, then the window's
             * own welcome.
             */
            const gettingInCheck = (): void => {
                // An invitation stands over the way in, its own step once per
                // arrival; what is under it arrives again once it is gone.
                const invite = source.invite?.get();
                if (invite !== undefined) {
                    if (invite.kind === "leaving" || gettingIn === "invite") return;
                    gettingIn = "invite";
                    const surface = onScreenId() === undefined ? "first_launch" : "add_account";
                    track(HAPPY_CLOUD_SERVERLESS, "onboarding_step_viewed", {
                        step: "invite",
                        surface,
                        previous_screen: placeArrive("step_invite", HAPPY_CLOUD_SERVERLESS, {
                            surface,
                        }),
                    });
                    return;
                }
                let next:
                    | {
                          readonly step: AnalyticsGettingInStep;
                          readonly surface: AnalyticsSignInSurface;
                          readonly subject: AnalyticsSubject;
                      }
                    | undefined;
                const cloud = source.cloudConnect?.get();
                if (cloud !== undefined) {
                    const step = cloudStepOf(cloud);
                    if (step === undefined) return;
                    if (step !== null)
                        next = {
                            step,
                            // The chat's is read once, as it opens.
                            surface:
                                (step === "interview" ? chatOpening?.surface : undefined) ??
                                source.cloudConnect!.surface(),
                            // The account's own flow, which is no server's.
                            subject: HAPPY_CLOUD_SERVERLESS,
                        };
                } else if (source.ways?.get().open)
                    next = { step: "welcome", surface: "add_account", subject: onScreenId() };
                // The window's own welcome hides every account.
                else if (source.welcomeShown())
                    next = { step: "welcome", surface: welcomeSurface(), subject: undefined };
                // A team server whose session ended shows only its sign-in.
                else if (serverSignInShown())
                    next = {
                        step: "server_sign_in",
                        surface: "sign_in_again",
                        subject: activeId(),
                    };
                // A server's own chat, in its setup's place.
                else if (chatOpening)
                    next = {
                        step: "interview",
                        surface: chatOpening.surface,
                        subject: chatOpening.subject,
                    };
                if (next?.step === gettingIn) return;
                // The chat is on screen once its first read answered, with
                // the face the server assigned it.
                const chat = next?.step === "interview" ? chatOpening?.store.get() : undefined;
                if (next?.step === "interview" && !chat?.loaded) return;
                gettingIn = next?.step;
                if (next)
                    track(next.subject, "onboarding_step_viewed", {
                        step: next.step,
                        surface: next.surface,
                        ...(chat?.avatar ? { interview_avatar: chat.avatar } : {}),
                        previous_screen: placeArrive(`step_${next.step}`, next.subject, {
                            surface: next.surface,
                        }),
                    });
                if (chat && chatOpening) chatOpening.arrivedAt ??= Date.now();
            };
            /** The signup chat on screen, and whose: the account's, or the server's own. */
            const chatCurrent = ():
                | Pick<ChatOpening, "store" | "subject" | "surface">
                | undefined => {
                const cloud = source.cloudConnect?.get();
                if (cloud !== undefined) {
                    const store = cloud.kind === "chat" ? source.cloudConnect?.chat() : undefined;
                    return (
                        store && {
                            store,
                            subject: HAPPY_CLOUD_SERVERLESS,
                            surface: source.cloudConnect!.surface(),
                        }
                    );
                }
                if (source.ways?.get().open || source.welcomeShown() || serverSignInShown())
                    return undefined;
                const id = activeId();
                const store = walks.get(id)?.chat?.();
                // Its account is on this device already.
                return store && { store, subject: id, surface: "add_account" };
            };
            /** Follows the chat on screen: one opening each, from its first request until it goes. */
            const chatFollow = (): void => {
                if (!reporting()) return;
                const next = chatCurrent();
                const ended = chatOpening;
                if (ended?.store === next?.store) return;
                if (ended) {
                    ended.stop();
                    // The account's chat says itself how it is left; a
                    // server's goes with its account, or as another is opened.
                    if (
                        typeof ended.subject === "string" &&
                        inChat() &&
                        !chatFinishing(ended.store)
                    ) {
                        const listed = options.happyAgents
                            .get()
                            .happyAgents.some((item) => item.id === ended.subject);
                        if (!listed) stepLeave("signed_out");
                        else if (activeId() !== ended.subject) stepLeave("account_switched");
                    }
                    chatOpening = undefined;
                }
                if (next) {
                    const { store } = next;
                    chatOpening = {
                        ...next,
                        ...(chatsForgotten.has(store) ? {} : { openedAt: Date.now() }),
                        prompts: new Map(),
                        acted: new Set(),
                        connectFailing: false,
                        stop: store.subscribe(() => {
                            if (chatOpening?.store !== store) return;
                            if (chatOpening.arrivedAt === undefined) check();
                            else chatPromptCheck();
                        }),
                    };
                }
                // The gates a chat stood over may show now.
                if (ended) walksCheck();
            };
            chatCheck = chatFollow;
            /** What the chat on screen asks now, said once per opening, and its server's failing. */
            const chatPromptCheck = (): void => {
                const opening = chatOpening;
                if (!reporting() || !opening || !onChat() || !windowVisible()) return;
                const chat = opening.store.get();
                const { input } = chat;
                const cloud = source.cloudConnect?.get();
                const now = Date.now();
                if (input.kind !== "none" && chat.awaiting !== null) {
                    if (!opening.prompts.has(chat.awaiting))
                        chatPromptSay(opening, chat.awaiting, now, {
                            prompt: input.kind,
                            ...("topic" in input && input.topic ? { topic: input.topic } : {}),
                            ...(input.kind === "step" ? { step: chatStepOf(input.step) } : {}),
                            ...(input.kind === "step" && input.focus ? { focus: input.focus } : {}),
                            ...(input.kind === "options"
                                ? { option_count: input.options.length }
                                : {}),
                        });
                } else if (
                    chat.status === "completable" &&
                    !chat.completing &&
                    // A message beside it changes nothing asked.
                    [...opening.prompts.values()].at(-1)?.about.prompt !== "complete"
                )
                    chatPromptSay(opening, `complete:${String(opening.prompts.size)}`, now, {
                        prompt: "complete",
                    });
                // As the screen says it: in the way of a card, and of nothing else.
                const failing =
                    cloud?.kind === "chat" &&
                    cloud.connectionFailed === true &&
                    input.kind === "step" &&
                    !chat.error;
                if (failing && !opening.connectFailing)
                    track(opening.subject, "onboarding_chat_failed", {
                        action: "connect",
                        error_code: chatErrorCode(source.cloudConnect?.chatConnectFault() ?? {}),
                        prompt: "step",
                        step: chatStepOf(input.step),
                        ...chatAbout(opening),
                    });
                opening.connectFailing = failing;
            };
            const chatPromptSay = (
                opening: ChatOpening,
                key: string,
                at: number,
                asked: Omit<ChatPromptAbout, "prompt_index">,
            ): void => {
                const { input } = opening.store.get();
                const from = opening.prompts.size === 0 ? opening.openedAt : opening.answeredAt;
                const about = { ...asked, prompt_index: opening.prompts.size + 1 };
                opening.prompts.set(key, { about, at });
                track(opening.subject, "onboarding_chat_prompt_shown", {
                    ...about,
                    ...(input.kind === "options"
                        ? {
                              is_multiple: input.multiple === true,
                              has_text: input.text !== undefined,
                          }
                        : {}),
                    ...(from === undefined ? {} : { wait: analyticsDuration(at - from) }),
                    ...chatAbout(opening),
                });
            };
            offResets.add(forget);
            /** The last move was a step back through history. */
            let historyBack = false;
            const check = (): void => {
                const history = source.history();
                if (followed?.history !== history) {
                    followed?.stop();
                    followed = {
                        history,
                        stop: history.subscribe(({ action }) => {
                            historyBack =
                                action.type === "BACK" ||
                                (action.type === "GO" && (action.index ?? 0) < 0);
                            check();
                        }),
                    };
                }
                if (!reporting()) return;
                chatFollow();
                // A sheet stands over whatever is under it, which arrives
                // again once the last sheet closes.
                if (sheets.length > 0) return;
                gettingInCheck();
                chatPromptCheck();
                localStepCheck();
                const happyAgentId = activeId();
                const cloud = source.cloudConnect?.get();
                // The welcome, local setup, Happy Cloud's sign-in in the
                // welcome's place, a team server's sign-in and a server's
                // setup are steps and gates; their own events say what shows.
                if (
                    source.covered() ||
                    gateCovers(happyAgentId) ||
                    serverSignInShown() ||
                    (cloud === undefined && chatOpening !== undefined) ||
                    (cloud !== undefined && cloud.start === true)
                ) {
                    arrival = undefined;
                    return;
                }
                const pathname = history.location.pathname;
                const key = cloud !== undefined ? "account_add" : `${happyAgentId}\n${pathname}`;
                if (key === arrival) return;
                // The chat, arrived at again as a dialog over it closed, is still the step on top.
                if (cloud !== undefined && gettingIn === "interview") {
                    arrival = key;
                    return;
                }
                const from = arrival;
                arrival = key;
                const placeBefore = placeTop.place;
                let viewed: Omit<AnalyticsEvents["screen_viewed"], "previous_screen"> | undefined;
                if (cloud !== undefined) viewed = { screen: "account_add" };
                else {
                    const route = source.routeOf(pathname);
                    const entry = options.happyAgents
                        .get()
                        .happyAgents.find((item) => item.id === happyAgentId);
                    const screen =
                        route &&
                        desktopScreenOf(
                            route,
                            (surfaceId) =>
                                entry?.session?.surfaces
                                    .catalog()
                                    .get()
                                    .surfaces.find((surface) => surface.id === surfaceId)?.type
                                    .kind,
                        );
                    if (screen === "conversation" && route?.kind === "chat") {
                        const kind = conversationKindOf(entry, route.chatId);
                        viewed = { screen, ...(kind ? { conversation_kind: kind } : {}) };
                    } else if (screen === "artifact" && route?.kind === "artifact") {
                        // Known when the list it was opened from has it; never waited for.
                        const type = entry?.session?.artifacts
                            .catalog()
                            .get()
                            .artifacts.find((artifact) => artifact.id === route.artifactId)?.type;
                        const artifactType = type === undefined ? undefined : ARTIFACT_TYPES[type];
                        viewed = {
                            screen,
                            ...(artifactType ? { artifact_type: artifactType } : {}),
                        };
                    } else if (screen) viewed = { screen };
                }
                // Leaving one tracked place for another is that place's
                // control: a step back in history is `back`, leaving Settings
                // for the app is `close`, and anything else opened it.
                const next = viewed?.screen ?? "other";
                // Happy Cloud's screen says itself how it is left.
                if (
                    from !== undefined &&
                    from !== "account_add" &&
                    placeBefore !== next &&
                    analyticsPlaceTracked(placeBefore)
                )
                    controlUse(
                        !analyticsPlaceTracked(next) ? "close" : historyBack ? "back" : "open",
                        !analyticsPlaceTracked(next) || historyBack ? {} : { target: next },
                    );
                historyBack = false;
                if (!viewed) {
                    // A screen the catalog does not list says nothing of itself.
                    if (placeTop.place !== "other") placeArrive("other", happyAgentId);
                    return;
                }
                const now = Date.now();
                const last = sentAt.get(viewed.screen);
                const core = (ANALYTICS_CORE_SCREENS as readonly string[]).includes(viewed.screen);
                // A core screen counts once in a while; every other on each arrival.
                if (core && last !== undefined && now - last < SCREEN_REPEAT_MS) {
                    placeArrive(viewed.screen, happyAgentId);
                    return;
                }
                sentAt.set(viewed.screen, now);
                track(happyAgentId, "screen_viewed", {
                    ...viewed,
                    previous_screen: placeArrive(viewed.screen, happyAgentId),
                });
            };
            const cloudUnsubscribe = source.cloudConnect?.subscribe(check);
            const waysUnsubscribe = source.ways?.subscribe(check);
            const inviteUnsubscribe = source.invite?.subscribe(check);
            cloudShown = () => source.cloudConnect?.get();
            localSetupOnTop = () =>
                source.localSetupShown() &&
                !source.welcomeShown() &&
                source.cloudConnect?.get() === undefined &&
                source.ways?.get().open !== true &&
                source.invite?.get() === undefined;
            const coveredUnsubscribe = source.coveredSubscribe(check);
            screenCheck = check;
            screensStop = () => {
                screenCheck = () => undefined;
                chatCheck = () => undefined;
                cloudShown = () => undefined;
                chatOpening?.stop();
                chatOpening = undefined;
                followed?.stop();
                followed = undefined;
                cloudUnsubscribe?.();
                waysUnsubscribe?.();
                inviteUnsubscribe?.();
                localSetupOnTop = () => true;
                coveredUnsubscribe();
                offResets.delete(forget);
            };
            check();
        },
        dispose() {
            setupStop();
            switchFinish();
            changesStop();
            signInLossesStop();
            crashStop?.();
            screensStop();
            preferenceUnsubscribe();
            directoryUnsubscribe();
            followed?.stop();
            if (typeof document !== "undefined")
                document.removeEventListener("visibilitychange", windowChanged);
            window.removeEventListener("focus", windowChanged);
            appOpenedCancel();
            window.removeEventListener("pagehide", closing);
            closers.clear();
        },
    };
}
