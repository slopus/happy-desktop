import {
    ANALYTICS_EFFORTS,
    ANALYTICS_INSTALL_ID_PATTERN,
    analyticsAccountProperties,
    analyticsClientCreate,
    analyticsErrorCodeOfStatus,
    analyticsErrorThrottleCreate,
    analyticsFailureKind,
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
    type AnalyticsAssistantStatus,
    type AnalyticsClient,
    type AnalyticsCommonProperties,
    type AnalyticsCreateErrorCode,
    type AnalyticsDesktopOs,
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
    happyAgentOnboardingCovers,
    happyAgentOnboardingGateStance,
    usageAnalyticsStoreCreate,
    type HappyAgentArtifactType,
    type HappyAgentBotSubtask,
    type ConversationEntry,
    type ConversationFailure,
    type HappyAgentActionResult,
    type HappyAgentActivity,
    type HappyAgentActivityModel,
    type HappyAgentIntegrationSnapshot,
    type HappyAgentIntegrationStore,
    type HappyAgentMobileConnectorSnapshot,
    type HappyAgentMobileConnectorStore,
    type HappyAgentMembersStore,
    type HappyAgentModelStore,
    type HappyAgentOnboardingFlow,
    type HappyAgentOnboardingGate,
    type HappyAgentOnboardingGateKind,
    type HappyAgentOnboardingLanding,
    type HappyAgentOnboardingSnapshot,
    type HappyAgentOnboardingStore,
    type HappyAgentTraceViewer,
    type HappyAgentWorkspaceSnapshot,
    type HappyAgentWorkspaceStore,
    type HappyCloudInviteSnapshot,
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
import type { DesktopSystem } from "../shared/desktopContract";
import type { AppHappyAgentUpdateStore, HappyAgentRoute } from "happy-desktop-app";
import type { CloudConnectView } from "happy-desktop-ui";
import type {
    DesktopCloudConnectReport,
    DesktopCloudConnectSurface,
} from "./desktopCloudConnectStore";
import type {
    DesktopCloudInviteJoinFailure,
    DesktopCloudInviteReport,
} from "./desktopCloudInviteStore";
import type { DesktopCloudWaitlistReport } from "./desktopCloudWaitlistStore";
import type { DesktopAgentBrokenStore } from "./desktopAgentBroken";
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
    /**
     * Reports this renderer start once, as soon as the active Happy Agent's
     * version is known or after a short wait without it.
     */
    appOpened(): void;
    /** What one Happy Agent's workspace reported doing. */
    activity(happyAgentId: string, activity: HappyAgentActivity): void;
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

/** What decides the screen on top of the window. */
export interface DesktopScreensSource {
    /** The router on screen: the active account's. */
    readonly history: () => {
        readonly location: { readonly pathname: string };
        subscribe(listener: () => void): () => void;
    };
    /** Parses a path into the place it names. */
    readonly routeOf: (pathname: string) => HappyAgentRoute | undefined;
    /**
     * The Happy Cloud screen; open over the app from the rail's "+", it is
     * `account_add`. Its steps are the way in, said with whose sign-in it is.
     */
    readonly cloudConnect?: {
        get(): CloudConnectView | undefined;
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

/**
 * The operating system this window runs on. The browser is not ours and gives
 * no typed answer, so this boundary reads its platform string once. Electron
 * ships for these three only, and the rest of its builds are Linux ones.
 */
export function desktopOs(): AnalyticsDesktopOs {
    const platform = (
        (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData
            ?.platform ?? navigator.platform
    ).toLowerCase();
    if (platform.startsWith("mac")) return "mac";
    if (platform.startsWith("win")) return "win";
    return "linux";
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
        case "deviceCode":
        case "deviceClaimed":
        case "deviceSigningIn":
        case "deviceEnded":
            return "qr_sign_in";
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

/** A server's gate kind as the catalog names it. */
const ONBOARDING_GATES = {
    profile: "profile",
    computer: "computer",
    mobileApp: "mobile_app",
    inference: "inference",
    plugins: "plugins",
    teammates: "teammates",
    paymentMethod: "payment_method",
    payment: "payment",
    unknown: "unknown",
} as const satisfies Record<HappyAgentOnboardingGateKind, AnalyticsOnboardingGate>;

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

/** Settings sections that are screens of their own in the catalog; any other is `settings`. */
const SETTINGS_SCREENS: Readonly<Record<string, AnalyticsScreen>> = {
    members: "team_members",
    teams: "teams",
    compute: "computers",
    "system-monitor": "computers",
    providers: "model_providers",
    plugins: "plugins",
    handbook: "handbook",
};

/** The catalog's screen a place is, if it is one. */
export function desktopScreenOf(route: HappyAgentRoute): AnalyticsScreen | undefined {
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
            return SETTINGS_SCREENS[route.section] ?? "settings";
        case "plugins":
        case "plugin":
        case "settingsPlugin":
            return "plugins";
        case "handbook":
        case "settingsHandbookItem":
            return "handbook";
        case "settingsComputerMonitor":
            return "computers";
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
        appOpened: () => undefined,
        activity: () => undefined,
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
            members: (store) => store,
            viewerSource: () => undefined,
        }),
        cloudConnectReport: () => undefined,
        cloudInviteReport: () => undefined,
        cloudWaitlistReport: () => undefined,
        signInEnded: () => undefined,
        wayChosen: () => undefined,
        accountSelected: () => undefined,
        screensFollow: () => undefined,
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
    const preferenceChanged = (): void => {
        analyticsStateMark(reporting());
        if (preference.get().usageAnalyticsEnabled) return;
        installation = undefined;
        installationRenew = true;
        installationDelete();
        for (const reset of offResets) reset();
    };
    const preferenceUnsubscribe = preference.subscribe(preferenceChanged);
    analyticsStateMark(reporting());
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
    }
    const walkReset = (walk: CloudWalk): void => {
        delete walk.startedAt;
        delete walk.shown;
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
    /** Rechecks every walk as the account on screen changes; a connection gone ends its walk. */
    const walksCheck = (): void => {
        const ids = new Set(options.happyAgents.get().happyAgents.map((item) => item.id));
        for (const [id, walk] of walks) {
            if (!ids.has(id)) walkReset(walk);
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
                activeId() === happyAgentId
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
                    inference?.kind === "inference" ? inference.signedIn : [],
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
                            ? entry.signedIn.find((id) => !walk.providersBefore.has(id))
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
            if (gate?.id !== walk.shown?.gate.id) {
                walk.shown = gate ? { gate, blocked: false } : undefined;
                if (gate) {
                    walk.arrivals.set(gate.id, now);
                    if (gate.scope === "server") walk.organization = true;
                    track(happyAgentId, "onboarding_gate_viewed", {
                        gate: ONBOARDING_GATES[gate.kind],
                        part: gatePart(gate),
                        requirement: gate.requirement,
                    });
                }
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
                let subscribers = 0;
                return {
                    ...store,
                    subscribe(listener) {
                        subscribers += 1;
                        walk.check = observe;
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
                            if (subscribers === 0 && walk.check === observe) delete walk.check;
                        };
                    },
                };
            },
            onboardingCompleted({ landing, first }) {
                if (!reporting()) return;
                const walk = walkOf(happyAgentId);
                // A completion ends a walk this device showed, or the
                // reader's onboarding even with no gate shown here; one a
                // finished reader sends again on a start is neither.
                if (walk.startedAt === undefined && !first) return;
                track(happyAgentId, "onboarding_completed", {
                    part: walk.organization ? "organization" : "person",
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
                return {
                    ...store,
                    subscribe(listener) {
                        return store.subscribe(() => {
                            observe();
                            listener();
                        });
                    },
                };
            },
            viewerSource(read) {
                viewerSources.set(happyAgentId, { read });
                viewers.delete(happyAgentId);
                viewersRead();
            },
        };
    };

    /** What follows the screen on top, until `dispose`. */
    let screensStop = (): void => undefined;

    /** What follows which screen is on top, once `screensFollow` starts it. */
    let screenCheck = (): void => undefined;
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
        switchAsked = undefined;
    });

    /** An account the rail asked to open, until the directory says it did. */
    let switchAsked:
        | { readonly from: string | undefined; readonly to: string; readonly at: number }
        | undefined;
    /** Says a switch once the account asked for is the one on screen; a refused one expires. */
    const switchCheck = (): void => {
        const asked = switchAsked;
        if (!asked) return;
        if (Date.now() - asked.at > SWITCH_WAIT_MS) {
            switchAsked = undefined;
            return;
        }
        if (onScreenId() !== asked.to) return;
        switchAsked = undefined;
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
        walksCheck();
        screenCheck();
    };
    const directoryUnsubscribe = options.happyAgents.subscribe(directoryChanged);
    /** What else counts an error once the window comes to the front. */
    const foregroundChecks = new Set<() => void>();
    const windowChanged = (): void => {
        directoryChanged();
        for (const check of foregroundChecks) check();
    };
    if (typeof document !== "undefined")
        document.addEventListener("visibilitychange", windowChanged);
    window.addEventListener("focus", windowChanged);
    directoryChanged();

    let appOpenedCancel = (): void => undefined;
    /** Whether the local Happy Agent's protocol is one this window cannot use. */
    const localProtocolMismatch = (): boolean =>
        options.happyAgents.get().happyAgents.find((item) => item.id === LOCAL_HAPPY_AGENT_ID)
            ?.protocolMismatch !== undefined;

    const pairingReport =
        (happyAgentId: string): MobilePairingReport =>
        (event, properties) =>
            track(happyAgentId, event, properties);

    return {
        preference,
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
                    assistantsSent.clear();
                    return;
                }
                const next = stepOf(localOnboardingStage(view));
                if (next !== step) {
                    step = next;
                    assistantsSent.clear();
                    track(LOCAL_HAPPY_AGENT_ID, "onboarding_step_viewed", { step: next });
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
            return {
                ...store,
                subscribe(listener) {
                    const unsubscribe = store.subscribe(() => {
                        observe(store.get());
                        // Setup holding the window or leaving it changes the screen on top.
                        screenCheck();
                        listener();
                    });
                    observe(store.get());
                    return unsubscribe;
                },
            };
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
        wayChosen(way, from) {
            // The "+" stands over the account on screen; the window's own
            // welcome hides every account.
            track(from === "add" ? onScreenId() : undefined, "onboarding_way_chosen", {
                way,
                surface: from === "add" ? "add_account" : welcomeSurface(),
            });
        },
        accountSelected(happyAgentId) {
            const from = onScreenId();
            if (from === happyAgentId) return;
            switchAsked = { from, to: happyAgentId, at: Date.now() };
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
                    track(HAPPY_CLOUD_SERVERLESS, "onboarding_step_viewed", {
                        step: "invite",
                        surface: onScreenId() === undefined ? "first_launch" : "add_account",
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
                            surface: source.cloudConnect!.surface(),
                            // The account's own flow, which is no server's.
                            subject: HAPPY_CLOUD_SERVERLESS,
                        };
                } else if (source.ways?.get().open)
                    next = { step: "welcome", surface: "add_account", subject: onScreenId() };
                // The window's own welcome hides every account.
                else if (source.welcomeShown())
                    next = { step: "welcome", surface: welcomeSurface(), subject: undefined };
                if (next?.step === gettingIn) return;
                gettingIn = next?.step;
                if (next)
                    track(next.subject, "onboarding_step_viewed", {
                        step: next.step,
                        surface: next.surface,
                    });
            };
            offResets.add(forget);
            const check = (): void => {
                const history = source.history();
                if (followed?.history !== history) {
                    followed?.stop();
                    followed = { history, stop: history.subscribe(check) };
                }
                if (!reporting()) return;
                gettingInCheck();
                localStepCheck();
                const happyAgentId = activeId();
                const cloud = source.cloudConnect?.get();
                // The welcome, local setup, Happy Cloud's sign-in in the
                // welcome's place, and a server's setup are no screen of the
                // catalog's; their own events say what shows.
                if (
                    source.covered() ||
                    gateCovers(happyAgentId) ||
                    (cloud !== undefined && cloud.start === true)
                ) {
                    arrival = undefined;
                    return;
                }
                const pathname = history.location.pathname;
                const key = cloud !== undefined ? "account_add" : `${happyAgentId}\n${pathname}`;
                if (key === arrival) return;
                arrival = key;
                let viewed: AnalyticsEvents["screen_viewed"] | undefined;
                if (cloud !== undefined) viewed = { screen: "account_add" };
                else {
                    const route = source.routeOf(pathname);
                    const screen = route && desktopScreenOf(route);
                    const entry = options.happyAgents
                        .get()
                        .happyAgents.find((item) => item.id === happyAgentId);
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
                if (!viewed) return;
                const now = Date.now();
                const last = sentAt.get(viewed.screen);
                if (last !== undefined && now - last < SCREEN_REPEAT_MS) return;
                sentAt.set(viewed.screen, now);
                track(happyAgentId, "screen_viewed", viewed);
            };
            const cloudUnsubscribe = source.cloudConnect?.subscribe(check);
            const waysUnsubscribe = source.ways?.subscribe(check);
            const inviteUnsubscribe = source.invite?.subscribe(check);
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
