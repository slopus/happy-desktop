import { useCallback, useSyncExternalStore } from "react";
import type {
    AppearanceStore,
    DesktopNotificationsStore,
    HappyAgentAttentionStore,
    HappyAgentCompletionSound,
    HappyAgentMessageSound,
    HappyAgentChangeTiersSnapshot,
    HappyAgentChangeTiersStore,
    ExperimentsStore,
    ProjectsVisibilityStore,
    GptLiveStore,
    HappyAgentInstructionsSnapshot,
    HappyAgentDebugLogSnapshot,
    HappyAgentSecurityPolicySnapshot,
    HappyAgentSecret,
    HappyAgentModelKey,
    HappyAgentCustomProviderEditor,
    HappyAgentProvidersSnapshot,
    HappyAgentProvidersStore,
    HappyAgentCloudConnection,
    HappyAgentCloudCredential,
    HappyAgentCloudProvidersSnapshot,
    HappyAgentProviderEntry,
    HappyAgentProviderSignInAccount,
    HappyAgentProviderUsageEntry,
    HappyAgentProviderSignInStore,
    HappyAgentSettingsSnapshot,
    HappyAgentSettingsStore,
    HappyAgentTaskSettingsSnapshot,
    HappyAgentRufloSettingsSnapshot,
    HappyAgentSidebarVisibilityStore,
    HappyAgentWindowStore,
    HappyAgentPluginsSnapshot,
    KeepAwakeStore,
    StatusBarStore,
    TitleShimmerStore,
    UsageAnalyticsStore,
} from "happy-desktop-state";
import {
    EXPERIMENTAL_FEATURES,
    HAPPY_AGENT_CHANGE_TIERS_MAX,
    HAPPY_AGENT_INSTRUCTIONS_MAX_BYTES,
    HAPPY_AGENT_SECURITY_POLICY_MAX_BYTES,
    happyAgentMenusDerive,
    happyAgentModelKey,
    happyAgentServiceName,
    happyAgentProviderServiceName,
    happyAgentThinkingLabel,
    experimentsStoreNoop,
    projectsVisibilityStoreNoop,
    projectsVisibilityConnection,
    gptLiveStoreNoop,
    happyAgentCloudStoreNoop,
    happyAgentAvailabilityProject,
    happyAgentIntegrationStoreNoop,
    happyAgentMobileConnectorStoreNoop,
    happyAgentIntegrationRemovalIncomplete,
    happyAgentVersionAtLeast,
    HAPPY_AGENT_COMPUTER_REMOVAL_VERSION,
    happyAgentProfileStoreNoop,
    happyAgentProviderUsageStoreNoop,
    type HappyAgentProviderUsageStore,
    happyAgentProvidersStoreNoop,
    happyAgentProviderSignInStoreNoop,
    happyAgentCredentialImportStoreNoop,
    happyAgentCloudProvidersStoreNoop,
    happyAgentCloudUsageStoreNoop,
    type HappyAgentCloudUsageReading,
    type HappyAgentCloudUsageSnapshot,
    happyAgentPoliciesStoreNoop,
    happyAgentRepositoriesStoreNoop,
    happyAgentPluginsStoreNone,
    happyAgentComputeStoreNoop,
    happyAgentTunnelsStoreNoop,
    type HappyAgentComputeSnapshot,
    happyAgentOnboardingSettingsStoreNoop,
    happyAgentPaymentsStoreNoop,
    happyAgentDailyUsageStoreNoop,
    happyAgentCloudProviderAddFlows,
    happyAgentCloudProviderAddLabelDefault,
    happyAgentCloudProviderAddNewAllowed,
    happyAgentCloudProviderAddOptions,
    happyAgentCloudProviderAddTeamOnly,
    happyAgentCloudConnectionNamed,
    happyAgentCloudCredentialEndpointVendor,
    happyAgentCloudCredentialReplaceable,
    happyAgentProviderAddLinkParse,
    happyAgentComputerMonitorLinkParse,
    type HappyAgentCloudProvidersStore,
    HAPPY_AGENT_INVITE_RESEND_COOLDOWN_MS,
    happyAgentMembersStoreNoop,
    happyCloudTeamsStoreNoop,
    happyCloudTeamGives,
    happyCloudTeamsHolds,
    type HappyAgentInvite,
    type HappyAgentInviteGrant,
    type HappyAgentInviteNotice,
    type HappyAgentMember,
    type HappyAgentMembersSnapshot,
    type HappyAgentCredentialImportSnapshot,
    happyAgentSecretsStoreNoop,
    happyAgentClusterSecretsStoreNoop,
    happyAgentVoiceSettingsStoreNoop,
    happyAgentWindowStoreNoop,
    happyAgentAttentionConnection,
    happyAgentAttentionStoreNoop,
    happyAgentSurfaceSupportStoreNone,
    keepAwakeStoreCreate,
    statusBarStoreNoop,
    desktopNotificationsStoreNoop,
    titleShimmerStoreNoop,
    HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT,
} from "happy-desktop-state";
import {
    happyAgentComposerModelControlProps,
    GptLiveVoiceSettings,
    HappyAgentAccountSettings,
    HappyAgentGeneralSettings,
    HappyAgentExperimentalSettings,
    HappyAgentConnectionSettingsSection,
    HappyAgentDebugLogPanel,
    HappyAgentDebugSettings,
    HappyAgentConsoleWatchSettings,
    type ConsoleWatchStore,
    consoleWatchStoreNoop,
    HappyAgentFileTierSettings,
    HappyAgentInstructionsSettings,
    HappyAgentMobileLinkDialog,
    HappyAgentMobileSettings,
    HappyAgentCustomProviderDialog,
    type HappyAgentCustomProviderDialogProps,
    HappyAgentProviderSettings,
    HappyAgentCredentialImport,
    HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS,
    HappyAgentAiProviders,
    type HappyAgentAiProviderCredentialRow,
    type HappyAgentAiProviderPool,
    type HappyAgentAiProviderRow,
    type HappyAgentAiProviderSheetProps,
    type HappyAgentProviderAddDialogProps,
    type HappyAgentProviderAddFormProps,
    type IconTileProps,
    HappyAgentDangerSettings,
    HappyAgentMembersSettings,
    type HappyAgentTeamChoiceRow,
    type HappyAgentInviteNoticeView,
    type HappyAgentInviteRow,
    Banner,
    type HappyAgentCredentialImportRow,
    HappyAgentProfilerSettings,
    HappyAgentProfileSettings,
    HappyAgentSecretSettings,
    HappyAgentSettingsShell,
    HappyAgentTaskSettings,
    HappyAgentRufloSettings,
    HappyAgentSurfaceSettings,
    GptLiveSettings,
    HappyAgentStateSettings,
    HappyAgentUsageSettings,
    happyAgentCloudPoolDetail,
    providerAccountName,
    type HappyAgentProviderRow,
    type HappyAgentProviderSignInDialogProps,
    type HappyAgentProviderSignInRow,
    type HappyAgentSecretRow,
    type HappyAgentSettingsCategory,
    type HappyAgentStateDocument,
    HappyCloudWebSettings,
} from "happy-desktop-ui";
import { HappyAgentVersionProvider } from "../HappyAgentVersionProvider";
import { AppOnboardingSettings } from "./AppOnboardingSettings";
import { AppPaymentsSettings } from "./AppPaymentsSettings";
import { AppComputeSettings } from "./AppComputeSettings";
import { AppTunnelsSettings } from "./AppTunnelsSettings";
import { AppTeamsSettings, appTeamsHeading } from "./AppTeamsSettings";
import { AppPoliciesSettings } from "./AppPoliciesSettings";
import { AppRepositoriesSettings } from "./AppRepositoriesSettings";
import { AppClusterSecretSettings } from "./AppClusterSecretSettings";
import { AppHandbookSettings } from "./AppHandbookSettings";
import { AppSystemMonitorSettings } from "./AppSystemMonitorSettings";
import { HappyAgentPluginsSurface } from "./HappyAgentPluginsSurface";
import { openExternalLink } from "../externalLink";
import { happyAgentSettingsCategoryAvailable } from "../happyAgentSettingsCategoryAvailable";
import {
    AppMobileDirectSection,
    appMobileDirectOff,
    appMobilePairingOptions,
} from "../components/AppMobilePairing";
import {
    hostHappyAgent,
    type AppHappyAgentDirectorySnapshot,
    type AppHappyAgentDirectoryStore,
    type AppHappyAgentAppVersions,
    type AppHappyAgentEntry,
} from "../AppHappyAgentView";

/** The categories the local settings window offers, in the order they are listed. */
export const HAPPY_AGENT_SETTINGS_CATEGORIES: readonly HappyAgentSettingsCategory[] = [
    // Listed in blocks of like things, the everyday ones first and unheaded.
    { icon: "settings", id: "general", label: "General", tone: "gray" },
    // Local author identity and the optional WorkOS account share one category.
    { icon: "users", id: "account", label: "Account", tone: "blue" },
    // Which of other people's tasks, docs, lists and calendars come to you. Its
    // address stays `sharing`, so links to it keep working.
    { icon: "bell", id: "sharing", label: "Notifications", tone: "red" },
    { icon: "mobile", id: "mobile-access", label: "Mobile access", tone: "green" },
    { icon: "call", id: "voice", label: "Voice", tone: "orange" },
    // Who is on a Happy Cloud server and the teams they are in, above what
    // its agents do; offered only there.
    { group: "Server", icon: "users", id: "members", label: "Members", tone: "orange" },
    { group: "Server", icon: "users", id: "teams", label: "Teams", tone: "green" },
    // The team's shared pages, which also hold its agents' instructions there;
    // offered only where the server keeps a handbook.
    { group: "Server", icon: "book", id: "handbook", label: "Handbook", tone: "orange" },
    // Who may do what with the server's computers, repositories, vaults,
    // plugins and secrets; offered where the server keeps policies.
    { group: "Server", icon: "shield", id: "policies", label: "Policies", tone: "purple" },
    // The machine the Happy Agent runs on, live; offered where it serves a monitor.
    { group: "Server", icon: "pulse", id: "system-monitor", label: "System monitor", tone: "teal" },
    // What agents on this machine are told, run on, and may use.
    { group: "Agents", icon: "doc", id: "instructions", label: "Instructions", tone: "purple" },
    { group: "Agents", icon: "globe", id: "providers", label: "Inference", tone: "indigo" },
    // The computers agents run on, beside the models they run; Happy Cloud only.
    { group: "Agents", icon: "terminal", id: "compute", label: "Compute", tone: "blue" },
    // The networks agents reach through happy-tunnel, beside the computers
    // they run on; Happy Cloud only.
    { group: "Agents", icon: "link", id: "tunnels", label: "Tunnels", tone: "red" },
    // The code agents work on, beside the computers they work on; Happy Cloud only.
    {
        group: "Agents",
        icon: "repository",
        id: "repositories",
        label: "Repositories",
        tone: "gray",
    },
    // Usage follows Inference's accounts read the other way round: which of
    // them exist, then what each has spent.
    { group: "Agents", icon: "zap", id: "usage", label: "Usage", tone: "teal" },
    { group: "Agents", icon: "lock", id: "secrets", label: "Secrets", tone: "green" },
    // The tools a machine offers agents and the server installed; listed only
    // where the machine serves plugins.
    { group: "Agents", icon: "plugin", id: "plugins", label: "Plugins", tone: "orange" },
    // Ruflo's general switch, above every conversation's own; off by default.
    { group: "Agents", icon: "branch", id: "ruflo", label: "Ruflo", tone: "purple" },
    // A Happy Cloud server's own setup. Administration and Danger are listed
    // only to its owners; Administration is what each person is asked for when
    // they first join and how long a task everyone left waits before it is
    // archived, listed only where the server reports either. Billing, the
    // server's credit and optional card, keeps its own gate: listed only where
    // the server takes payments and the reader holds `payments.manage`, owner
    // or not. Its ID stays `payments`, which
    // happy-cluster links as `happy://settings/payments`.
    { group: "Admin", icon: "shield", id: "administration", label: "Administration", tone: "blue" },
    { group: "Admin", icon: "zap", id: "payments", label: "Billing", tone: "green" },
    { group: "Admin", icon: "alert", id: "danger", label: "Danger", tone: "red" },
    // How each project's changes are split into tiers in the Changes listing.
    { group: "Advanced", icon: "file-diff", id: "file-tiers", label: "File tiers", tone: "orange" },
    { group: "Advanced", icon: "spark", id: "experimental", label: "Experimental", tone: "purple" },
    { group: "Advanced", icon: "code", id: "debug", label: "Dev tools", tone: "gray" },
];

export const HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY = "general";

/** The Admin group's categories, listed and opened only for a server's owners. */
const ADMIN_CATEGORIES: ReadonlySet<string> = new Set(["administration", "danger"]);

/** Categories that were folded into another, by their old address. */
export const HAPPY_AGENT_SETTINGS_MOVED_CATEGORIES: Readonly<Record<string, string>> = {
    surfaces: "sharing",
    tasks: "sharing",
    // Team servers are added and removed by asking the Chief of Staff now.
    servers: "general",
    onboarding: "administration",
    // Agents link to `happy://settings/policy`, which the published link
    // grammar names; the page itself is Policies.
    policy: "policies",
};

/**
 * The category a `happy://settings/<page>` link opens here, or nothing when
 * this window has no such page. Import lives on the Inference page.
 */
export function happyAgentSettingsSectionOf(page: string): string | undefined {
    const section =
        page === "providers/import" || happyAgentProviderAddLinkParse(page) !== undefined
            ? "providers"
            : happyAgentComputerMonitorLinkParse(page) !== undefined
              ? "compute"
              : page;
    return happyAgentSettingsCategoryExists(section) ? section : undefined;
}

/**
 * Opens what a settings page names beyond its category: Import's scan on a
 * desktop, or an AI provider's add dialog. Where there is no scan, as on the
 * web, the import page opens the add dialog's choices instead.
 */
export function happyAgentSettingsPageOpen(
    session:
        | {
              readonly credentialImport?: () => { dialogOpen(): void } | undefined;
              readonly cloudProviders?: () => HappyAgentCloudProvidersStore | undefined;
          }
        | undefined,
    page: string,
): void {
    if (page === "providers/import") {
        const scan = session?.credentialImport?.();
        if (scan) scan.dialogOpen();
        else session?.cloudProviders?.()?.addOpen();
        return;
    }
    const add = happyAgentProviderAddLinkParse(page);
    if (add) session?.cloudProviders?.()?.addOpen(add);
}

/** True when `section` addresses a category this window actually has. */
export function happyAgentSettingsCategoryExists(section: string): boolean {
    return HAPPY_AGENT_SETTINGS_CATEGORIES.some((category) => category.id === section);
}

export interface AppHappyAgentDebugTargetSnapshot {
    readonly error?: string;
    readonly status: "stopped" | "starting" | "running" | "stopping" | "unavailable" | "error";
    readonly url?: string;
}

/** The native debugger state projected into the settings route. */
export interface AppHappyAgentDebugSnapshot {
    readonly daemon: AppHappyAgentDebugTargetSnapshot;
    readonly daemonConnected: boolean;
    readonly error?: string;
    readonly loading: boolean;
    readonly main: AppHappyAgentDebugTargetSnapshot;
    readonly renderer: AppHappyAgentDebugTargetSnapshot;
    readonly supported: boolean;
}

/** Framework-neutral adapter for the desktop debugger capability. */
export interface AppHappyAgentDebugStore {
    /**
     * Saves a fresh Dev tools snapshot to a file on this machine and resolves
     * with its absolute path; rejects where the host cannot save one.
     */
    diagnosticsWrite(kind: "raw-state" | "state-log", text: string): Promise<string>;
    get(): AppHappyAgentDebugSnapshot;
    subscribe(listener: () => void): () => void;
    debugAllStart(): void;
    debugAllStop(): void;
    daemonInspectorStart(): void;
    daemonInspectorStop(): void;
    mainInspectorStart(): void;
    mainInspectorStop(): void;
    rendererInspectorStart(): void;
    rendererInspectorStop(): void;
}

/** One Happy Agent version the person may run, published or already downloaded. */
export interface AppHappyAgentDaemonVersion {
    readonly downloaded: boolean;
    readonly prerelease: boolean;
    readonly version: string;
}

/** One agent the daemon is still waiting on, and the stage it is finishing. */
export interface AppHappyAgentDrainAgent {
    readonly id: string;
    readonly stage: "inference" | "tools" | "compaction" | "settlement";
}

/** One runtime component whose admitted work has not drained yet. */
export interface AppHappyAgentDrainComponent {
    readonly name: string;
    readonly count: number;
    readonly agents?: readonly AppHappyAgentDrainAgent[];
    readonly truncated?: boolean;
}

/**
 * Why the daemon is being taken down and brought back. `reload` is one this
 * window did not start: `happy-agent reload`, run from a terminal or an agent.
 */
export type AppHappyAgentDaemonRestartReason = "install" | "restart" | "reload";

/** The steps a restart runs through, in the order it runs them. */
export type AppHappyAgentDaemonRestartStep = "draining" | "stopping" | "starting" | "reconnecting";

/**
 * Where a deliberate agent restart has got to. Every fact here is the daemon's
 * own report of itself, so a surface showing it states rather than estimates.
 */
export type AppHappyAgentDaemonInstall =
    /** No restart running — and how a finished one ends, so the screen leaves. */
    | { readonly phase: "idle" }
    | {
          readonly phase: "draining";
          readonly reason: AppHappyAgentDaemonRestartReason;
          readonly version: string;
          /** When the whole restart began (epoch ms); absent from an older host. */
          readonly startedAt?: number;
          readonly waitingFor: readonly AppHappyAgentDrainComponent[];
          /**
           * The most open work this drain has held at once, which the share
           * already finished is measured against.
           */
          readonly waitingPeak: number;
          /** The drain has run long enough to be worth offering a way out of. */
          readonly killable: boolean;
      }
    | {
          readonly phase: "stopping";
          readonly reason: AppHappyAgentDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
          /** The drain was cut short, so work was interrupted rather than finished. */
          readonly killed: boolean;
      }
    | {
          readonly phase: "starting";
          readonly reason: AppHappyAgentDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
      }
    | {
          readonly phase: "reconnecting";
          readonly reason: AppHappyAgentDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
          /** When the restart itself finished (epoch ms), when the host knows. */
          readonly finishedAt?: number;
      }
    | {
          readonly phase: "error";
          readonly reason: AppHappyAgentDaemonRestartReason;
          readonly version: string;
          readonly startedAt?: number;
          readonly message: string;
          /** The step that was running when it failed. */
          readonly failedAt: AppHappyAgentDaemonRestartStep;
      };

/** The managed Happy Agent installation projected into General settings. */
export interface AppHappyAgentDaemonSnapshot {
    readonly availableVersion?: string;
    readonly error?: string;
    readonly installedVersion?: string;
    readonly managed: boolean;
    readonly message?: string;
    readonly operation: "idle" | "checking" | "downloading" | "upgrading";
    readonly runningVersion?: string;
    readonly runtime: "stopped" | "starting" | "ready";
    readonly updateAvailable: boolean;
    /** Newest first; empty until the first catalog read answers. */
    readonly versions: readonly AppHappyAgentDaemonVersion[];
    /** A downloaded version waiting on the person to install it. */
    readonly readyVersion?: string;
    readonly install: AppHappyAgentDaemonInstall;
}

export interface AppHappyAgentDaemonStore {
    daemonCheck(): void;
    /** Drains and restarts the local daemon onto the downloaded version. */
    daemonInstall(): void;
    /** Hands the window back once a failed install has been read. */
    daemonInstallDismiss(): void;
    /** Stops waiting for the drain and takes the daemon down now. */
    daemonInstallKill(): void;
    /** Drains and restarts the daemon on the version it is already running. */
    daemonRestart(): void;
    daemonUpgrade(): void;
    daemonVersionSelect(version: string): void;
    get(): AppHappyAgentDaemonSnapshot;
    subscribe(listener: () => void): () => void;
}

export interface AppHappyAgentProfilerCapabilities {
    readonly liveDebuggerAttach: boolean;
    readonly nativeTrace: boolean;
    readonly processMetrics: boolean;
    readonly reactAttribution: boolean;
    readonly reactDevtoolsProfiling: boolean;
    readonly rendererMetrics: boolean;
}

export interface AppHappyAgentProfilerSnapshot {
    readonly artifactPath?: string;
    readonly capabilities: AppHappyAgentProfilerCapabilities;
    readonly error?: string;
    readonly partialReason?: string;
    readonly status:
        | "stopped"
        | "starting"
        | "running"
        | "stopping"
        | "partial"
        | "error"
        | "unavailable";
}

/** Framework-neutral adapter for the native renderer profiler capability. */
export interface AppHappyAgentProfilerStore {
    get(): AppHappyAgentProfilerSnapshot;
    profilerStart(): void;
    profilerStop(): void;
    subscribe(listener: () => void): () => void;
}

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
    experimental: "Features still being built",
    voice: "Voice calls, controller and prompt",
    debug: "Live state, debuggers and renderer profiles",
    general: "Appearance, behavior and new-session defaults",
    sharing: "Which of other people’s tasks, docs, lists and calendars come to you",
    "mobile-access": "Use Happy on your phone with this computer",
    account: "Your name, photo and Happy account",
    "file-tiers": "Which changed files are listed apart",
    instructions: "Agent guidance and permission review for this machine",
    secrets: "Environment variables for agents",
    plugins: "Tools agents use, and the services they connect to",
    ruflo: "An optional orchestration engine for extra agents, off by default",
    providers: "The models agents run on, and the accounts behind them",
    members: "Who is on this server, and their teams",
    teams: "Who holds which permissions on this server",
    handbook: "The team's shared pages and its agents' instructions",
    "system-monitor": "The machine this Happy Agent runs on, live",
    usage: "What each provider account has spent",
    repositories: "The code this server's agents work on",
    policies:
        "Who may do what with this server's computers, repositories, vaults, plugins, secrets and memory",
    compute: "The computers agents run on",
    tunnels: "The networks agents reach through happy-tunnel",
    administration: "How this server is set up for everyone on it",
    danger: "Deleting this server for everyone",
    payments: "Credit, an optional card on file and what agents spend",
};

/** What a plugin's page inside Plugins is headed with: its name, and its version once known. */
function pluginHeadingOf(
    plugins: HappyAgentPluginsSnapshot,
    pluginId: string,
): { readonly title: string; readonly description?: string } {
    const plugin = plugins.plugins.find((entry) => entry.id === pluginId);
    const installation = plugins.installations.find((entry) => entry.pluginId === pluginId);
    return {
        title: plugin?.name ?? installation?.name ?? pluginId,
        ...(plugin ? { description: `Version ${plugin.version}` } : {}),
    };
}

/** A computer's monitor page, headed by the computer's name as Compute lists it. */
function computerMonitorHeadingOf(
    compute: HappyAgentComputeSnapshot,
    computerId: string,
): { readonly title: string; readonly description: string } {
    const machine = compute.machines.find((entry) => entry.id === computerId);
    return {
        title: machine?.name ?? "Computer",
        description:
            machine?.hostname && machine.hostname !== machine.name
                ? `System monitor · ${machine.hostname}`
                : "System monitor",
    };
}

/** Stands in where the host cannot hold the machine awake, keeping hook order fixed. */
const keepAwakeStoreNone = keepAwakeStoreCreate({ mode: "off" });

/** Stands in where the host sends no usage events, so the view subscribes unconditionally. */
const usageAnalyticsAbsentSnapshot = {
    usageAnalyticsEnabled: false,
    usageAnalyticsSaveFailed: false,
} as const;
const usageAnalyticsAbsent: UsageAnalyticsStore = {
    get: () => usageAnalyticsAbsentSnapshot,
    subscribe: () => () => undefined,
    usageAnalyticsUpdate: () => undefined,
};

/** The cloud web app's session at the edge: its server, switching, and signing out. */
export interface AppCloudWebSession {
    readonly serverName: string;
    onServerSwitch(): void;
    onSignOut(): void;
}

export interface AppHappyAgentSettingsViewProps {
    appearance: AppearanceStore;
    /** Opens a page in the person's own browser, such as a provider's sign-in page. */
    externalLinkOpen?: (url: string) => void;
    /** Present only in the cloud web app. */
    cloudWebSession?: AppCloudWebSession;
    /** The renderer and native app versions every server shares; absent outside the desktop shell. */
    appVersions?: AppHappyAgentAppVersions;
    /** Managed Happy Agent controls, present only in the native desktop shell. */
    daemon?: AppHappyAgentDaemonStore;
    /**
     * Whether this window offers the features that are not finished yet. Absent
     * in a host that remembers no such choice, which withholds them.
     */
    experiments?: ExperimentsStore;
    /**
     * Whether the primary connection hides its Projects section. Absent in a
     * host that remembers no such choice, which offers no control for it.
     */
    projectsVisibility?: ProjectsVisibilityStore;
    /** Whether this window sends product analytics events. Absent where it sends none. */
    usageAnalytics?: UsageAnalyticsStore;
    gptLive?: GptLiveStore;
    /** Absent where the host cannot hold the machine awake. */
    keepAwake?: KeepAwakeStore;
    /** When each connection chimes. Absent where the host plays no sound. */
    attention?: HappyAgentAttentionStore;
    statusBar?: StatusBarStore;
    /** The Dock badge and subtask dot switches. Absent where the host keeps no such choice. */
    notifications?: DesktopNotificationsStore;
    /** The window's sidebar, whose width the category column matches. */
    sidebarVisibility?: HappyAgentSidebarVisibilityStore;
    /** Every Happy Agent in this window, including the one whose catalog is read. */
    debug?: AppHappyAgentDebugStore;
    /** The console mark's switch; absent from production builds. */
    consoleWatch?: ConsoleWatchStore;
    profiler?: AppHappyAgentProfilerStore;
    happyAgents: AppHappyAgentDirectoryStore;
    onClose(): void;
    onCategorySelect(id: string): void;
    /** Opens a person's profile on a Happy Cloud server. */
    onUserProfileOpen?(happyAgentId: string, userId: string): void;
    /** Opens one plugin of this window's Happy Agent, where it is set up and connected. */
    onPluginOpen?(pluginId: string): void;
    /** Opens one page of Settings › Handbook, or its home for none. */
    onHandbookItemOpen?(itemId?: string): void;
    /** The page open inside Handbook, when the address names one. */
    handbookItemId?: string;
    /** The plugin open inside Plugins, when the address names one. */
    pluginId?: string;
    /** Opens one Happy Cloud computer's system monitor inside Settings › Compute. */
    onComputerMonitorOpen?(computerId: string): void;
    /** The computer whose system monitor is open inside Compute, when the address names one. */
    computerMonitorId?: string;
    /** Opens one Happy Cloud secret inside Settings › Secrets, as a tunnel's route links to it. */
    onClusterSecretOpen?(secretId: string): void;
    /** The Happy Cloud secret open inside Secrets, when the address names one. */
    clusterSecretId?: string;
    platform?: "desktop" | "web";
    section: string;
    settings: HappyAgentSettingsStore;
    /** Window-local preference for animated activity titles. */
    titleShimmer?: TitleShimmerStore;
    windowState?: HappyAgentWindowStore;
}

/**
 * Local route glue for the settings window. It subscribes once each to the
 * appearance, model-catalog, and preference stores and projects the catalog into
 * the props the shared `happy-desktop-ui` settings surfaces take; every layout and
 * visual decision lives there.
 */
export function AppHappyAgentSettingsView(props: AppHappyAgentSettingsViewProps) {
    // Dev Tools prints every store snapshot verbatim, so the stores an ordinary
    // category would materialize only while it is open are materialized there
    // too. Reading raw state means reading the live thing, not a stale copy.
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const experimentsStore = props.experiments ?? experimentsStoreNoop;
    const gptLiveStore = props.gptLive ?? gptLiveStoreNoop;
    const gptLive = useSyncExternalStore(
        gptLiveStore.subscribe,
        gptLiveStore.get,
        gptLiveStore.get,
    );
    const experiments = useSyncExternalStore(
        experimentsStore.subscribe,
        experimentsStore.get,
        experimentsStore.get,
    );
    const projectsVisibilityStore = props.projectsVisibility ?? projectsVisibilityStoreNoop;
    const projectsVisibility = useSyncExternalStore(
        projectsVisibilityStore.subscribe,
        projectsVisibilityStore.get,
        projectsVisibilityStore.get,
    );
    const usageAnalyticsStore = props.usageAnalytics ?? usageAnalyticsAbsent;
    const usageAnalytics = useSyncExternalStore(
        usageAnalyticsStore.subscribe,
        usageAnalyticsStore.get,
        usageAnalyticsStore.get,
    );
    const titleShimmerStore = props.titleShimmer ?? titleShimmerStoreNoop;
    const titleShimmer = useSyncExternalStore(
        titleShimmerStore.subscribe,
        titleShimmerStore.get,
        titleShimmerStore.get,
    );
    const keepAwakeStore = props.keepAwake ?? keepAwakeStoreNone;
    const keepAwake = useSyncExternalStore(
        keepAwakeStore.subscribe,
        keepAwakeStore.get,
        keepAwakeStore.get,
    );
    const attentionStore = props.attention ?? happyAgentAttentionStoreNoop;
    const attention = useSyncExternalStore(
        attentionStore.subscribe,
        attentionStore.get,
        attentionStore.get,
    );
    const statusBarStore = props.statusBar ?? statusBarStoreNoop;
    const statusBar = useSyncExternalStore(
        statusBarStore.subscribe,
        statusBarStore.get,
        statusBarStore.get,
    );
    const notificationsStore = props.notifications ?? desktopNotificationsStoreNoop;
    const notifications = useSyncExternalStore(
        notificationsStore.subscribe,
        notificationsStore.get,
        notificationsStore.get,
    );
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const host = hostHappyAgent(directory);
    const happyCloud = host?.happyCloud === true;
    // Followed while Settings is open: whether Administration is listed at all
    // depends on the server reporting onboarding or task auto-archive settings.
    const onboardingSettingsStore = host?.session?.onboardingSettings?.();
    const onboardingSettings = useSyncExternalStore(
        (onboardingSettingsStore ?? happyAgentOnboardingSettingsStoreNoop).subscribe,
        (onboardingSettingsStore ?? happyAgentOnboardingSettingsStoreNoop).get,
        (onboardingSettingsStore ?? happyAgentOnboardingSettingsStoreNoop).get,
    );
    // Followed while Settings is open: Billing is listed only once the server
    // has said it takes payments and the reader may manage them; a refusal
    // hides it without an error.
    const paymentsStore = host?.session?.payments?.();
    const payments = useSyncExternalStore(
        (paymentsStore ?? happyAgentPaymentsStoreNoop).subscribe,
        (paymentsStore ?? happyAgentPaymentsStoreNoop).get,
        (paymentsStore ?? happyAgentPaymentsStoreNoop).get,
    );
    // Subscribing is what starts the read, so the instructions are asked for
    // only while this window is open, and only once however often it is.
    // Happy Cloud lists no Instructions, so nothing reads them there.
    const handbook = host?.session?.handbook?.();
    const handbookPresent = handbook !== undefined;
    const instructionsStore = happyCloud ? undefined : host?.session?.instructions;
    const instructions = useSyncExternalStore(
        instructionsStore?.subscribe ?? noSubscribe,
        instructionsStore?.get ?? instructionsUnavailable,
        instructionsStore?.get ?? instructionsUnavailable,
    );
    // Likewise its security policy, the Instructions category's other document.
    const securityPolicyStore = happyCloud ? undefined : host?.session?.securityPolicy;
    const securityPolicy = useSyncExternalStore(
        securityPolicyStore?.subscribe ?? noSubscribe,
        securityPolicyStore?.get ?? securityPolicyUnavailable,
        securityPolicyStore?.get ?? securityPolicyUnavailable,
    );
    const paymentsAbsent = !paymentsStore || (!payments.loading && !payments.available);
    // A link to Administration on a server that reports no onboarding gate the
    // team may set and no task auto-archive delay opens the default category,
    // once the server has said so.
    const onboardingAbsent =
        !onboardingSettingsStore || (!onboardingSettings.loading && !onboardingSettings.available);
    // Followed while Settings is open: the Admin group is listed only once the
    // server has said the reader is an owner, and a link to it from anyone else
    // opens the default category.
    const membersStore = host?.session?.members?.();
    const members = useSyncExternalStore(
        (membersStore ?? happyAgentMembersStoreNoop).subscribe,
        (membersStore ?? happyAgentMembersStoreNoop).get,
        (membersStore ?? happyAgentMembersStoreNoop).get,
    );
    const owner = members.owner;
    // Plugins is listed only where the machine serves them.
    const pluginsStore = host?.session?.plugins?.();
    const adminAbsent = !membersStore || (!members.loading && !owner);
    // The system monitor is listed once the Happy Agent says it serves its
    // machine's telemetry, directly or through a System Monitor Surface.
    const surfaces = host?.session?.surfaces;
    const surfaceSupportStore = surfaces?.support() ?? happyAgentSurfaceSupportStoreNone;
    const surfaceSupport = useSyncExternalStore(
        surfaceSupportStore.subscribe,
        surfaceSupportStore.get,
        surfaceSupportStore.get,
    );
    const systemMonitorShown =
        surfaces !== undefined &&
        (surfaceSupport.hostSystemMonitor === "supported" ||
            surfaceSupport.systemMonitors === "supported");
    const section =
        happyAgentSettingsCategoryAvailable(props.section, happyCloud) &&
        !(ADMIN_CATEGORIES.has(props.section) && adminAbsent) &&
        !(props.section === "administration" && onboardingAbsent) &&
        !(props.section === "payments" && paymentsAbsent) &&
        !(props.section === "plugins" && pluginsStore === undefined) &&
        !(props.section === "policies" && host?.session?.policies?.() === undefined) &&
        !(props.section === "teams" && host?.session?.cloudTeams?.() === undefined) &&
        !(props.section === "handbook" && !handbookPresent) &&
        !(props.section === "system-monitor" && !systemMonitorShown)
            ? props.section
            : HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY;
    const stateOpen = section === "debug";
    const repositoriesStore = host?.session?.repositories?.();
    const computeStore = host?.session?.compute?.();
    const tunnelsStore = host?.session?.tunnels?.();
    const teamsStore = host?.session?.cloudTeams?.();
    // A category the host cannot serve is left out of the list rather than
    // shown and refused.
    const categories = HAPPY_AGENT_SETTINGS_CATEGORIES.filter(
        (category) =>
            happyAgentSettingsCategoryAvailable(category.id, happyCloud) &&
            (category.id !== "members" || membersStore !== undefined) &&
            (category.id !== "repositories" || repositoriesStore !== undefined) &&
            (category.id !== "policies" || host?.session?.policies?.() !== undefined) &&
            (category.id !== "compute" || computeStore !== undefined) &&
            (category.id !== "tunnels" || tunnelsStore !== undefined) &&
            (category.id !== "plugins" || pluginsStore !== undefined) &&
            (category.id !== "teams" || teamsStore !== undefined) &&
            (category.id !== "handbook" || handbookPresent) &&
            (category.id !== "system-monitor" || systemMonitorShown) &&
            (!ADMIN_CATEGORIES.has(category.id) || owner) &&
            (category.id !== "administration" ||
                (onboardingSettingsStore !== undefined && onboardingSettings.available)) &&
            (category.id !== "payments" || (paymentsStore !== undefined && payments.available)),
    );
    const hostAvailability = host?.session
        ? happyAgentAvailabilityProject(host.session.connection.get(), true, {
              status: host.status,
              ...(host.message === undefined ? {} : { message: host.message }),
          })
        : undefined;
    const unavailable =
        hostAvailability?.online === false
            ? (hostAvailability.refusal ?? hostAvailability.message)
            : host?.session
              ? undefined
              : "The local Happy Agent is unavailable.";
    const happyAgentOnline = (): boolean => {
        const current = hostHappyAgent(props.happyAgents.get());
        return current?.session
            ? happyAgentAvailabilityProject(current.session.connection.get(), true, {
                  status: current.status,
                  ...(current.message === undefined ? {} : { message: current.message }),
              }).online
            : false;
    };
    // The catalog shown is this machine's: providers are configured in the Happy Agent
    // the window runs on, and the defaults chosen here are the window's own.
    const modelStore = host?.session?.models;
    const models = useSyncExternalStore(
        modelStore?.subscribe ?? noSubscribe,
        modelStore?.get ?? modelsUnloaded,
        modelStore?.get ?? modelsUnloaded,
    );
    const settings = useSyncExternalStore(
        props.settings.subscribe,
        props.settings.get,
        props.settings.get,
    );
    const profileStore =
        (section === "account" || stateOpen ? host?.session?.profile?.() : undefined) ??
        happyAgentProfileStoreNoop;
    const profile = useSyncExternalStore(
        profileStore.subscribe,
        profileStore.get,
        profileStore.get,
    );
    // The connection keeps both identities synchronized. This category only
    // observes their already-warm snapshots while it is visible.
    const cloudStore =
        (!happyCloud && (section === "account" || stateOpen)
            ? host?.session?.cloud?.()
            : undefined) ?? happyAgentCloudStoreNoop;
    const cloud = useSyncExternalStore(cloudStore.subscribe, cloudStore.get, cloudStore.get);
    const happyIntegrationStore =
        (section === "mobile-access" || stateOpen
            ? host?.session?.happyIntegration?.()
            : undefined) ?? happyAgentIntegrationStoreNoop;
    const happyIntegration = useSyncExternalStore(
        happyIntegrationStore.subscribe,
        happyIntegrationStore.get,
        happyIntegrationStore.get,
    );
    // A computer linked through the Happy server already reaches every phone
    // on the account; connecting one directly leaves that link as it is.
    const relayLinked = happyIntegration.configured === true;
    // Phones paired directly, and every pairing this category opens. Its
    // pairing code is secret, so Dev Tools never prints it.
    const mobileConnectorOwned =
        section === "mobile-access" ? host?.session?.mobileConnector?.() : undefined;
    const mobileConnectorStore = mobileConnectorOwned ?? happyAgentMobileConnectorStoreNoop;
    const mobileConnector = useSyncExternalStore(
        mobileConnectorStore.subscribe,
        mobileConnectorStore.get,
        mobileConnectorStore.get,
    );
    // Phones pair only directly, so a Happy Agent that reports direct off
    // leaves Connect a phone out.
    const directOff = appMobileDirectOff(mobileConnector.connector);
    // Connect a phone directly, beside a computer's Happy server link.
    const directOnly = relayLinked && !directOff;
    // The pairing dialog; the local desktop's guided setup has its own dialog.
    const pairingDialogOpen = mobileConnector.pairingOpen && happyIntegration.setup === undefined;
    // Secrets are safe metadata only. The store starts its repeating read while
    // this category (or raw Dev Tools state) watches it and stops immediately
    // when the surface leaves. Happy Cloud keeps a typed catalog instead of the
    // daemon's environment bundles, and answers the daemon's routes with 404.
    const secretsWatched = section === "secrets" || stateOpen;
    const secretsStore =
        (secretsWatched && !happyCloud ? host?.session?.secrets?.() : undefined) ??
        happyAgentSecretsStoreNoop;
    const secrets = useSyncExternalStore(
        secretsStore.subscribe,
        secretsStore.get,
        secretsStore.get,
    );
    const clusterSecretsStore =
        (secretsWatched && happyCloud ? host?.session?.clusterSecrets?.() : undefined) ??
        happyAgentClusterSecretsStoreNoop;
    const clusterSecrets = useSyncExternalStore(
        clusterSecretsStore.subscribe,
        clusterSecretsStore.get,
        clusterSecretsStore.get,
    );
    // The Providers category is the only thing that reads this, and subscribing
    // is what starts the work: the daemon's configuration is read, and re-read
    // every few seconds, only while that category is the one on screen.
    const providersStore =
        (section === "providers" || stateOpen ? host?.session?.providers : undefined) ??
        happyAgentProvidersStoreNoop;
    const providers = useSyncExternalStore(
        providersStore.subscribe,
        providersStore.get,
        providersStore.get,
    );
    // Each account's sign-in is followed only while the category is on screen.
    const providerSignInStore =
        (section === "providers" ? host?.session?.providerSignIn?.() : undefined) ??
        happyAgentProviderSignInStoreNoop;
    const providerSignIn = useSyncExternalStore(
        providerSignInStore.subscribe,
        providerSignInStore.get,
        providerSignInStore.get,
    );
    // Import exists only on a Happy Cloud server reached from a desktop, and
    // looks for nothing until the person asks it to.
    const credentialImportStore =
        section === "providers" ? host?.session?.credentialImport?.() : undefined;
    // The member list is read, and re-read every few seconds, while Settings
    // is open on a Happy Cloud server; the reader's role picks the Admin group.
    const membersShown = section === "members" ? membersStore : undefined;
    // The repository list is read, and re-read every few seconds, only while
    // Repositories is on screen.
    const repositoriesShown = section === "repositories" ? repositoriesStore : undefined;
    const repositories = useSyncExternalStore(
        (repositoriesShown ?? happyAgentRepositoriesStoreNoop).subscribe,
        (repositoriesShown ?? happyAgentRepositoriesStoreNoop).get,
        (repositoriesShown ?? happyAgentRepositoriesStoreNoop).get,
    );
    // Names the plugin that manages a repository, with its picture; read only
    // while Repositories is on screen.
    const repositoryPluginsStore = repositoriesShown ? host?.session?.plugins?.() : undefined;
    const repositoryPlugins = useSyncExternalStore(
        (repositoryPluginsStore ?? happyAgentPluginsStoreNone).subscribe,
        (repositoryPluginsStore ?? happyAgentPluginsStoreNone).get,
        (repositoryPluginsStore ?? happyAgentPluginsStoreNone).get,
    );
    // The policies are read while Policies is on screen, and while a page
    // that marks what a policy decided about its objects is: each of those
    // reads the policies covering one object from the same list.
    const policiesStore = host?.session?.policies?.();
    const policiesWatched =
        section === "policies" ||
        section === "repositories" ||
        section === "compute" ||
        section === "secrets" ||
        section === "plugins" ||
        section === "tunnels";
    const policiesShown = policiesWatched ? policiesStore : undefined;
    const policies = useSyncExternalStore(
        (policiesShown ?? happyAgentPoliciesStoreNoop).subscribe,
        (policiesShown ?? happyAgentPoliciesStoreNoop).get,
        (policiesShown ?? happyAgentPoliciesStoreNoop).get,
    );
    // Pools and machines are read, and re-read every few seconds, only while
    // Compute is on screen.
    const computeShown = section === "compute" ? computeStore : undefined;
    const pluginsShown = section === "plugins" ? pluginsStore : undefined;
    const genUiActionResults = pluginsShown ? host?.session?.genUiActionResults?.() : undefined;
    const plugins = useSyncExternalStore(
        (pluginsShown ?? happyAgentPluginsStoreNone).subscribe,
        (pluginsShown ?? happyAgentPluginsStoreNone).get,
        (pluginsShown ?? happyAgentPluginsStoreNone).get,
    );
    const compute = useSyncExternalStore(
        (computeShown ?? happyAgentComputeStoreNoop).subscribe,
        (computeShown ?? happyAgentComputeStoreNoop).get,
        (computeShown ?? happyAgentComputeStoreNoop).get,
    );
    // Tunnels are read, and followed through their events, only while Tunnels
    // is on screen.
    const tunnelsShown = section === "tunnels" ? tunnelsStore : undefined;
    const tunnels = useSyncExternalStore(
        (tunnelsShown ?? happyAgentTunnelsStoreNoop).subscribe,
        (tunnelsShown ?? happyAgentTunnelsStoreNoop).get,
        (tunnelsShown ?? happyAgentTunnelsStoreNoop).get,
    );
    // Teams are read, and followed through their events, only while Teams
    // is on screen.
    const teamsShown = section === "teams" ? teamsStore : undefined;
    const teams = useSyncExternalStore(
        (teamsShown ?? happyCloudTeamsStoreNoop).subscribe,
        (teamsShown ?? happyCloudTeamsStoreNoop).get,
        (teamsShown ?? happyCloudTeamsStoreNoop).get,
    );
    // AI providers exist only on Happy Cloud; the list is followed while
    // Providers or Usage is on screen.
    const cloudProvidersStore =
        section === "providers" || section === "usage"
            ? host?.session?.cloudProviders?.()
            : undefined;
    const cloudProviders = useSyncExternalStore(
        (cloudProvidersStore ?? happyAgentCloudProvidersStoreNoop).subscribe,
        (cloudProvidersStore ?? happyAgentCloudProvidersStoreNoop).get,
        (cloudProvidersStore ?? happyAgentCloudProvidersStoreNoop).get,
    );
    // How much of each provider's accounts is used, read while Providers is on screen.
    const cloudUsageStore = section === "providers" ? host?.session?.cloudUsage?.() : undefined;
    const cloudUsage = useSyncExternalStore(
        (cloudUsageStore ?? happyAgentCloudUsageStoreNoop).subscribe,
        (cloudUsageStore ?? happyAgentCloudUsageStoreNoop).get,
        (cloudUsageStore ?? happyAgentCloudUsageStoreNoop).get,
    );
    const credentialImport = useSyncExternalStore(
        (credentialImportStore ?? happyAgentCredentialImportStoreNoop).subscribe,
        (credentialImportStore ?? happyAgentCredentialImportStoreNoop).get,
        (credentialImportStore ?? happyAgentCredentialImportStoreNoop).get,
    );
    // The voice controller and prompt are read, and re-read every few seconds,
    // only while the Voice category is on screen, including while calls are off.
    // They are this agent's, which hosts every call started on it.
    const voiceAvailability = host ? gptLive.availability.get(host.id) : undefined;
    const voiceAccountId = host ? gptLive.accountIds.get(host.id) : undefined;
    // Identity contract: GptLiveSettings reads accounts from a ref callback,
    // which runs again whenever this callback changes. Only a different agent
    // may read again, or every published read would trigger the next one.
    const voiceHostId = host?.id;
    const voiceAccountsRead = useCallback(() => {
        if (voiceHostId) gptLiveStore.availabilityRead(voiceHostId);
    }, [gptLiveStore, voiceHostId]);
    const voiceAccountSelect = useCallback(
        (accountId: string) => {
            if (voiceHostId) gptLiveStore.accountSelect(voiceHostId, accountId);
        },
        [gptLiveStore, voiceHostId],
    );
    /** The window's call, when this agent hosts it. */
    const voiceCall =
        host && gptLive.call.kind !== "idle" && gptLive.call.connectionId === host.id
            ? gptLive.call
            : undefined;
    const voiceSettingsStore =
        (section === "voice" || stateOpen ? host?.session?.voiceSettings : undefined) ??
        happyAgentVoiceSettingsStoreNoop;
    const voiceSettings = useSyncExternalStore(
        voiceSettingsStore.subscribe,
        voiceSettingsStore.get,
        voiceSettingsStore.get,
    );
    // The Usage category is the only thing that reads these, and subscribing is
    // what starts the work: the daemon is asked what its accounts have spent,
    // and the clock ticks the time left until each reset, only while that
    // category is the one on screen.
    const usageOpen = section === "usage";
    // Inference reads the same entries for when each account was last used and
    // how its login refreshes, without the token counts Usage follows.
    const usageStore =
        (usageOpen || stateOpen || section === "providers"
            ? host?.session?.providerUsage
            : undefined) ?? happyAgentProviderUsageStoreNoop;
    const usage = useSyncExternalStore(
        usageOpen ? usageOpenSubscribe(usageStore) : usageStore.subscribe,
        usageStore.get,
        usageStore.get,
    );
    // The year of daily totals behind the activity grid, read only while Usage is on screen.
    const dailyUsageStore =
        (usageOpen ? host?.session?.dailyUsage?.() : undefined) ?? happyAgentDailyUsageStoreNoop;
    const dailyUsage = useSyncExternalStore(
        dailyUsageStore.subscribe,
        dailyUsageStore.get,
        dailyUsageStore.get,
    );
    // The clock is not part of raw state: nothing there counts down, and a
    // ticking second would republish every snapshot on the page for nothing.
    const clockStore = usageOpen || section === "providers" ? host?.session?.clock : undefined;
    const currentTime = useSyncExternalStore(
        clockStore?.subscribe ?? noSubscribe,
        clockStore?.get ?? clockStopped,
        clockStore?.get ?? clockStopped,
    );
    // Tiers are one list for the window, remembered by the host's workspace;
    // every machine's Changes is split by these.
    const changeTiersStore = happyCloud ? undefined : host?.session?.workspace.changeTiers;
    const changeTiers = useSyncExternalStore(
        changeTiersStore?.subscribe ?? noSubscribe,
        changeTiersStore?.get ?? changeTiersNone,
        changeTiersStore?.get ?? changeTiersNone,
    );
    const windowStateStore = props.windowState ?? happyAgentWindowStoreNoop;
    const windowState = useSyncExternalStore(
        windowStateStore.subscribe,
        windowStateStore.get,
        windowStateStore.get,
    );
    const debugStore = (section === "debug" ? props.debug : undefined) ?? debugStoreNoop;
    const debug = useSyncExternalStore(debugStore.subscribe, debugStore.get, debugStore.get);
    const consoleWatchStore = props.consoleWatch ?? consoleWatchStoreNoop;
    const consoleWatch = useSyncExternalStore(
        consoleWatchStore.subscribe,
        consoleWatchStore.get,
        consoleWatchStore.get,
    );
    const debugLogStore = section === "debug" ? host?.session?.debugLog : undefined;
    const debugLog = useSyncExternalStore(
        debugLogStore?.subscribe ?? noSubscribe,
        debugLogStore?.get ?? debugLogEmpty,
        debugLogStore?.get ?? debugLogEmpty,
    );
    const profilerStore = (section === "debug" ? props.profiler : undefined) ?? profilerStoreNoop;
    const profiler = useSyncExternalStore(
        profilerStore.subscribe,
        profilerStore.get,
        profilerStore.get,
    );
    const daemonStore = (section === "general" ? props.daemon : undefined) ?? daemonStoreNoop;
    const daemon = useSyncExternalStore(daemonStore.subscribe, daemonStore.get, daemonStore.get);
    const daemonView: AppHappyAgentDaemonSnapshot = {
        ...daemon,
        ...(host?.version ? { runningVersion: host.version } : {}),
        runtime:
            host?.status === "connected"
                ? "ready"
                : host?.status === "connecting"
                  ? "starting"
                  : "stopped",
    };
    const catalog = models.type === "ready" ? models.catalog : undefined;
    // What a new session starts on. Only Local Happy lets the person change
    // these model defaults here; Happy Cloud picks them on the server.
    const selection = models.type === "ready" ? models.defaultSelection : undefined;
    const defaultMenus =
        catalog && selection
            ? happyAgentMenusDerive(catalog, {
                  ...selection,
                  permissionMode: settings.defaultPermissionMode,
              })
            : undefined;
    const sessionClock = host?.session?.clock;
    const mobileSetup = happyIntegrationStore.mobileSetup;
    // Linking a phone opens a dialog over Mobile Access: the download code
    // beside the pairing code.
    const mobileLink =
        section === "mobile-access" && happyIntegration.setup && mobileSetup && sessionClock
            ? {
                  step: happyIntegration.setup,
                  setup: mobileSetup,
                  pairingOptions: appMobilePairingOptions({
                      layout: "dialog",
                      direct: mobileConnectorStore,
                      snapshot: mobileConnector,
                      clock: sessionClock,
                      online: happyAgentOnline,
                      ...(unavailable === undefined ? {} : { unavailable }),
                  }),
              }
            : undefined;
    // A team's page is a page inside Teams, its header leading back to the list.
    const teamHeading = teamsShown ? appTeamsHeading(teams, teamsShown) : undefined;
    // A plugin's page is a page inside Plugins, its header leading back to the list.
    const pluginOpen =
        pluginsShown !== undefined && props.pluginId !== undefined ? props.pluginId : undefined;
    const pluginHeading =
        pluginOpen === undefined ? undefined : pluginHeadingOf(plugins, pluginOpen);
    // A computer's monitor is a page inside Compute, its header leading back to the list.
    const computerMonitorStore =
        computeShown !== undefined && props.computerMonitorId !== undefined
            ? host?.session?.computerMonitor?.(props.computerMonitorId)
            : undefined;
    const computerMonitorHeading =
        computerMonitorStore === undefined || props.computerMonitorId === undefined
            ? undefined
            : computerMonitorHeadingOf(compute, props.computerMonitorId);
    const subpageHeading = teamHeading ?? pluginHeading ?? computerMonitorHeading;
    // The shell every category stands in. Handbook draws it itself, since its
    // header names the open page and carries that page's controls.
    const shell = {
        activeCategoryId: section,
        // The handbook is a page tree beside its editor; it takes the lane
        // rather than the column.
        ...(section === "handbook" ||
        section === "system-monitor" ||
        computerMonitorStore !== undefined
            ? { body: "fill" as const }
            : {}),
        categories,
        onCategorySelect: props.onCategorySelect,
        onClose: props.onClose,
        ...(teamHeading
            ? { onBack: teamHeading.onBack }
            : pluginHeading
              ? { onBack: () => props.onCategorySelect("plugins") }
              : computerMonitorHeading
                ? { onBack: () => props.onCategorySelect("compute") }
                : {}),
        windowControls: props.platform === "desktop",
        windowFullScreen: windowState.fullScreen,
        windowTrafficLights: windowState.trafficLights,
        connectionRail: windowState.connectionRail,
        sidebarWidth: props.sidebarVisibility?.get().width,
    };
    const page = (
        <HappyAgentSettingsShell
            {...shell}
            description={
                subpageHeading
                    ? subpageHeading.description
                    : section === "secrets" && happyCloud
                      ? "Keys and credentials agents use without seeing them"
                      : CATEGORY_DESCRIPTIONS[section]
            }
            title={
                subpageHeading?.title ??
                categories.find((category) => category.id === section)?.label ??
                "Settings"
            }
        >
            {section === "experimental" ? (
                <HappyAgentExperimentalSettings
                    features={[
                        // Voice calls is switched on the Voice page, the one
                        // place that names what it turns on.
                        ...EXPERIMENTAL_FEATURES.filter((feature) => feature.id !== "voice").map(
                            (feature) => ({
                                ...feature,
                                enabled: experiments[feature.id],
                            }),
                        ),
                    ]}
                    onFeatureChange={(id, enabled) => {
                        const feature = EXPERIMENTAL_FEATURES.find((feature) => feature.id === id);
                        if (feature)
                            experimentsStore.featureUpdate(feature.id, enabled, "experiments");
                    }}
                />
            ) : section === "voice" ? (
                props.gptLive ? (
                    <>
                        <GptLiveSettings
                            enabled={experiments.voice && gptLive.gptLiveEnabled}
                            {...(voiceAvailability?.status === "ready"
                                ? { accounts: voiceAvailability.availability.accounts }
                                : {})}
                            {...(voiceAccountId ? { accountId: voiceAccountId } : {})}
                            checking={voiceAvailability?.status === "checking"}
                            accountsVisible
                            onAccountSelect={voiceAccountSelect}
                            onAccountsRead={voiceAccountsRead}
                            // The one Voice calls switch: the experiment that
                            // allows calls and the window's own choice move together.
                            onEnabledChange={(enabled) => {
                                if (enabled)
                                    experimentsStore.featureUpdate("voice", true, "experiments");
                                gptLiveStore.gptLiveEnabledUpdate(enabled);
                                if (!enabled)
                                    experimentsStore.featureUpdate("voice", false, "experiments");
                            }}
                        />
                        {
                            <GptLiveVoiceSettings
                                loading={voiceSettings.loading}
                                unavailable={
                                    unavailable ??
                                    voiceSettings.error?.message ??
                                    (voiceSettings.settings
                                        ? undefined
                                        : "This Happy Agent has no voice settings yet. Update it to choose the voice controller and prompt.")
                                }
                                {...(voiceSettings.menus
                                    ? {
                                          controller: happyAgentComposerModelControlProps(
                                              voiceSettings.menus,
                                              {
                                                  disabled: voiceSettings.saving,
                                                  onModelChange: (selection) => {
                                                      if (happyAgentOnline())
                                                          voiceSettingsStore.controllerModelUpdate(
                                                              selection,
                                                          );
                                                  },
                                                  onEffortChange: (effort) => {
                                                      if (happyAgentOnline())
                                                          voiceSettingsStore.controllerEffortUpdate(
                                                              effort,
                                                          );
                                                  },
                                              },
                                          ),
                                      }
                                    : {})}
                                {...(voiceSettings.settings?.effectiveController.notice
                                    ? {
                                          controllerNotice:
                                              voiceSettings.settings.effectiveController.notice,
                                      }
                                    : {})}
                                {...(voiceSettings.settings?.effectiveController.speed
                                    ? { speed: voiceSettings.settings.effectiveController.speed }
                                    : {})}
                                speeds={voiceSettings.settings?.effectiveController.speeds ?? []}
                                speedDefault={
                                    (voiceSettings.settings?.controller.speed ?? null) === null
                                }
                                onSpeedChange={(speed) => {
                                    if (happyAgentOnline())
                                        voiceSettingsStore.controllerSpeedUpdate(speed);
                                }}
                                prompt={
                                    voiceSettings.promptDraft ??
                                    voiceSettings.settings?.effectiveSystemPrompt ??
                                    ""
                                }
                                promptCustom={
                                    (voiceSettings.settings?.systemPromptOverride ?? null) !== null
                                }
                                promptEditing={voiceSettings.promptDraft !== undefined}
                                onPromptChange={voiceSettingsStore.promptDraftUpdate}
                                onPromptCancel={voiceSettingsStore.promptDraftCancel}
                                onPromptSave={() => {
                                    if (happyAgentOnline()) voiceSettingsStore.promptSave();
                                }}
                                onPromptReset={() => {
                                    if (happyAgentOnline()) voiceSettingsStore.promptReset();
                                }}
                                promptRestart={
                                    voiceCall?.kind === "connecting" && voiceCall.restarting
                                        ? "restarting"
                                        : voiceCall?.kind === "active" &&
                                            voiceSettings.promptRevision !==
                                                (gptLive.promptRevision ?? 0)
                                          ? "available"
                                          : undefined
                                }
                                onPromptRestart={() => {
                                    // This page and the call both use this agent's settings.
                                    // A changed host/store invalidates this click.
                                    if (
                                        happyAgentOnline() &&
                                        hostHappyAgent(props.happyAgents.get())?.session
                                            ?.voiceSettings === voiceSettingsStore
                                    )
                                        gptLiveStore.callRestart();
                                }}
                                promptRestartError={
                                    voiceCall?.kind === "ended" && voiceCall.restarting
                                        ? voiceCall.message
                                        : undefined
                                }
                                onPromptDefaultCopy={() => {
                                    const text = voiceSettings.settings?.defaultSystemPrompt;
                                    if (text !== undefined)
                                        void navigator.clipboard
                                            ?.writeText(text)
                                            .catch(() => undefined);
                                }}
                                saving={voiceSettings.saving}
                                {...(voiceSettings.saveError
                                    ? { saveError: voiceSettings.saveError.message }
                                    : {})}
                            />
                        }
                    </>
                ) : null
            ) : section === "mobile-access" ? (
                <>
                    <HappyAgentMobileSettings
                        configured={happyIntegration.configured}
                        updatedAt={happyIntegration.updatedAt}
                        management={happyIntegration.management}
                        onManagementCancel={happyIntegrationStore.mobileManagementCancel}
                        onManagementConfirm={happyIntegrationStore.mobileManagementConfirm}
                        // What Disconnect does depends on the running Agent: from
                        // this version it deletes the computer from the account.
                        removesComputer={happyAgentVersionAtLeast(
                            host?.version,
                            HAPPY_AGENT_COMPUTER_REMOVAL_VERSION,
                        )}
                        removalIncomplete={happyAgentIntegrationRemovalIncomplete(happyIntegration)}
                        onRemovalRetry={() => {
                            if (happyAgentOnline())
                                happyIntegrationStore.happyIntegrationDisconnect();
                        }}
                        onReconnect={() => {
                            if (happyAgentOnline())
                                happyIntegrationStore.happyIntegrationReconnect();
                        }}
                        disconnecting={happyIntegration.disconnecting}
                        onDisconnect={() => {
                            if (happyAgentOnline())
                                happyIntegrationStore.happyIntegrationDisconnectRequest();
                        }}
                        pairingDirectOnly={directOnly}
                        onPairingOptionsOpen={() => {
                            if (!happyAgentOnline() || directOff) return;
                            // The local desktop shows the download code beside the
                            // pairing code, unless it is already linked through the
                            // Happy server.
                            if (mobileSetup && !relayLinked) mobileSetup.start();
                            else mobileConnectorOwned?.pairingOpen();
                        }}
                        // Pairing opens in a dialog over the rows.
                        {...(pairingDialogOpen && sessionClock
                            ? {
                                  pairingOptions: appMobilePairingOptions({
                                      layout: "dialog",
                                      direct: mobileConnectorStore,
                                      snapshot: mobileConnector,
                                      clock: sessionClock,
                                      online: happyAgentOnline,
                                      ...(unavailable === undefined ? {} : { unavailable }),
                                  }).view,
                                  onPairingOptionsClose: () => mobileConnectorOwned?.pairingClose(),
                              }
                            : {})}
                        pairingOff={directOff}
                        // Reported off by the Happy Agent, the direct section is left out.
                        {...(!directOff
                            ? {
                                  direct: sessionClock ? (
                                      <AppMobileDirectSection
                                          direct={mobileConnectorStore}
                                          snapshot={mobileConnector}
                                          clock={sessionClock}
                                          online={happyAgentOnline}
                                          {...(unavailable === undefined ? {} : { unavailable })}
                                      />
                                  ) : null,
                              }
                            : {})}
                        pairingStarting={happyIntegration.pairingStarting}
                        status={happyIntegration.status}
                        {...(happyIntegration.error
                            ? { error: happyIntegration.error.message }
                            : {})}
                        {...(happyIntegration.disconnectError
                            ? { disconnectError: happyIntegration.disconnectError.message }
                            : {})}
                        {...(happyIntegration.message ? { message: happyIntegration.message } : {})}
                        {...(unavailable === undefined ? {} : { unavailable })}
                    />
                    {mobileLink ? (
                        <HappyAgentMobileLinkDialog
                            step={mobileLink.step}
                            pairingOptions={mobileLink.pairingOptions}
                            onContinue={mobileLink.setup.continue}
                            onClose={mobileLink.setup.close}
                        />
                    ) : null}
                </>
            ) : section === "debug" ? (
                <>
                    <HappyAgentStateSettings
                        {...(debug.supported
                            ? {
                                  onPathWrite: (text: string) =>
                                      debugStore.diagnosticsWrite("raw-state", text),
                              }
                            : {})}
                        documents={stateDocuments({
                            appearance,
                            cloud,
                            experiments,
                            happyIntegration,
                            instructions,
                            models,
                            profile,
                            providers,
                            secrets: happyCloud ? clusterSecrets : secrets,
                            securityPolicy,
                            settings,
                            titleShimmer,
                            usage,
                            windowState,
                        })}
                    />
                    <HappyAgentDebugLogPanel
                        {...(debug.supported
                            ? {
                                  onPathWrite: (text: string) =>
                                      debugStore.diagnosticsWrite("state-log", text),
                              }
                            : {})}
                        discardedEntries={debugLog.discardedEntries}
                        entries={debugLog.entries}
                    />
                    <HappyAgentDebugSettings
                        daemon={debug.daemon}
                        daemonConnected={debug.daemonConnected}
                        error={debug.error}
                        loading={debug.loading}
                        main={debug.main}
                        onAllStart={debugStore.debugAllStart}
                        onAllStop={debugStore.debugAllStop}
                        onDaemonStart={debugStore.daemonInspectorStart}
                        onDaemonStop={debugStore.daemonInspectorStop}
                        onMainStart={debugStore.mainInspectorStart}
                        onMainStop={debugStore.mainInspectorStop}
                        onRendererStart={debugStore.rendererInspectorStart}
                        onRendererStop={debugStore.rendererInspectorStop}
                        renderer={debug.renderer}
                        supported={debug.supported}
                    />
                    {props.consoleWatch ? (
                        <HappyAgentConsoleWatchSettings
                            enabled={consoleWatch.enabled}
                            onEnabledChange={consoleWatchStore.enabledUpdate}
                        />
                    ) : null}
                    <HappyAgentProfilerSettings
                        artifactPath={profiler.artifactPath}
                        capabilities={profiler.capabilities}
                        error={profiler.error}
                        onStart={profilerStore.profilerStart}
                        onStop={profilerStore.profilerStop}
                        partialReason={profiler.partialReason}
                        status={profiler.status}
                        supported={profiler.status !== "unavailable"}
                    />
                </>
            ) : section === "ruflo" ? (
                directory.happyAgents.map((entry) => (
                    <HappyAgentConnectionSettingsSection
                        connectionLabel={entry.label}
                        key={entry.id}
                        {...entryUnavailable(entry)}
                    >
                        <AppHappyAgentRufloSettings entry={entry} />
                    </HappyAgentConnectionSettingsSection>
                ))
            ) : section === "sharing" ? (
                directory.happyAgents.map((entry) => (
                    <HappyAgentConnectionSettingsSection
                        connectionLabel={entry.label}
                        key={entry.id}
                        {...entryUnavailable(entry)}
                    >
                        <AppHappyAgentAutoJoinSettings entry={entry} entity="task" />
                        <AppHappyAgentAutoJoinSettings entry={entry} entity="surface" />
                    </HappyAgentConnectionSettingsSection>
                ))
            ) : section === "account" ? (
                // The local author identity and optional WorkOS connection.
                <>
                    {props.cloudWebSession ? (
                        <HappyCloudWebSettings
                            onServerSwitch={props.cloudWebSession.onServerSwitch}
                            onSignOut={props.cloudWebSession.onSignOut}
                            serverName={props.cloudWebSession.serverName}
                        />
                    ) : null}
                    <HappyAgentProfileSettings
                        dirty={profile.dirty}
                        email={profile.email}
                        loading={profile.loading}
                        name={profile.name}
                        onEmailChange={(value) => profileStore.emailUpdate(value)}
                        onNameChange={(value) => profileStore.displayNameUpdate(value)}
                        onRevert={() => profileStore.profileRevert()}
                        onSave={() => {
                            if (happyAgentOnline()) void profileStore.profileSave();
                        }}
                        saving={profile.saving}
                        // Photo changes are not held back while the Happy Agent
                        // looks offline: picking and cropping are local, and a
                        // send that cannot reach it says so in the dialog.
                        onPhotoChoose={(file) => void profileStore.photoChoose(file)}
                        onPhotoCropCancel={() => profileStore.photoCropCancel()}
                        onPhotoCropConfirm={(region) => void profileStore.photoCropConfirm(region)}
                        onPhotoRemove={() => void profileStore.photoRemove()}
                        photoRemoving={profile.photoActivity === "removing"}
                        photoUploading={profile.photoActivity === "uploading"}
                        {...(profile.photo === undefined ? {} : { photo: profile.photo })}
                        // While a crop is open its dialog says why a send failed.
                        {...(profile.photoCrop
                            ? {
                                  photoCrop: {
                                      source: profile.photoCrop,
                                      saving: profile.photoActivity === "uploading",
                                      ...(profile.photoError ? { error: profile.photoError } : {}),
                                  },
                              }
                            : profile.photoError
                              ? { photoError: profile.photoError }
                              : {})}
                        // A team member's first save is what creates them, and
                        // a photo belongs to someone who already exists.
                        {...(profile.saved
                            ? {}
                            : { photoUnavailable: "Save your name first, then add a photo" })}
                        {...(profile.error ? { error: profile.error.message } : {})}
                        {...(profile.saveError ? { saveError: profile.saveError } : {})}
                        {...(unavailable === undefined ? {} : { unavailable })}
                    />
                    {/* The web app's Happy Cloud session stands in for the
                        machine's own WorkOS connection, which it has none of. */}
                    {happyCloud || props.cloudWebSession ? null : (
                        <HappyAgentAccountSettings
                            authorizationCompleting={cloud.authorizationCompleting}
                            authorizationStarting={cloud.authorizationStarting}
                            disconnecting={cloud.disconnecting}
                            onConnect={() => {
                                if (happyAgentOnline()) cloudStore.cloudAccountConnect();
                            }}
                            onDisconnect={() => {
                                if (happyAgentOnline()) cloudStore.cloudAccountDisconnect();
                            }}
                            status={cloud.status}
                            {...(cloud.error ? { error: cloud.error.message } : {})}
                            {...(cloud.user ? { email: cloud.user.email } : {})}
                            {...(unavailable === undefined ? {} : { unavailable })}
                        />
                    )}
                </>
            ) : section === "file-tiers" ? (
                fileTierSettings(changeTiers, changeTiersStore, unavailable)
            ) : section === "instructions" ? (
                <HappyAgentInstructionsSettings
                    documents={[
                        {
                            bytes: instructions.bytes,
                            description:
                                "Given to every agent this machine starts, on top of the project's own AGENTS.md.",
                            dirty: instructions.dirty,
                            error: documentError(instructionsStore, instructions),
                            id: "agents",
                            label: "AGENTS.md",
                            loading: documentLoading(instructionsStore, instructions),
                            maximumBytes: HAPPY_AGENT_INSTRUCTIONS_MAX_BYTES,
                            onRevert: () => instructionsStore?.revert(),
                            onSave: () => {
                                if (happyAgentOnline()) instructionsStore?.save();
                            },
                            onValueChange: (value) => instructionsStore?.draftUpdate(value),
                            path: INSTRUCTIONS_PATH,
                            placeholder: "Anything every agent on this machine should know…",
                            saveError: instructions.saveError?.message,
                            saving: instructions.saving,
                            value: instructions.draft,
                            ...(unavailable === undefined
                                ? {}
                                : {
                                      saveDisabled: true,
                                      saveDisabledReason: unavailable,
                                  }),
                        },
                        {
                            bytes: securityPolicy.bytes,
                            description:
                                "Applied when this machine reviews whether an agent action is allowed.",
                            dirty: securityPolicy.dirty,
                            error: documentError(securityPolicyStore, securityPolicy),
                            id: "security",
                            label: "SECURITY.md",
                            loading: documentLoading(securityPolicyStore, securityPolicy),
                            maximumBytes: HAPPY_AGENT_SECURITY_POLICY_MAX_BYTES,
                            onRevert: () => securityPolicyStore?.revert(),
                            onSave: () => {
                                if (happyAgentOnline()) securityPolicyStore?.save();
                            },
                            onValueChange: (value) => securityPolicyStore?.draftUpdate(value),
                            path: SECURITY_POLICY_PATH,
                            placeholder: "Rules for deciding which agent actions are allowed…",
                            saveError: securityPolicy.saveError?.message,
                            saving: securityPolicy.saving,
                            value: securityPolicy.draft,
                            ...(unavailable === undefined
                                ? {}
                                : {
                                      saveDisabled: true,
                                      saveDisabledReason: unavailable,
                                  }),
                        },
                    ]}
                />
            ) : section === "providers" ? (
                <>
                    {cloudProvidersStore ? (
                        <HappyAgentAiProviders
                            pools={cloudUsagePools(cloudProviders, cloudUsage)}
                            scope={cloudProviders.listScope}
                            providers={cloudProviderRows(cloudProviders, cloudUsage)}
                            loading={cloudProviders.loading}
                            {...(cloudProviders.error
                                ? { error: cloudProviders.error.message }
                                : {})}
                            {...(cloudProviders.saveError
                                ? { saveError: cloudProviders.saveError.message }
                                : {})}
                            {...(cloudProviders.add && !cloudProviders.add.anchor
                                ? {
                                      add: {
                                          ...providerAddProps(
                                              cloudProviders,
                                              cloudProvidersStore,
                                              props.externalLinkOpen,
                                          ),
                                          ...(providers.customProvidersManageable
                                              ? {
                                                    onCustomProviderCreate: () => {
                                                        if (!happyAgentOnline()) return;
                                                        cloudProvidersStore.addClose();
                                                        providersStore.customProviderCreateOpen();
                                                    },
                                                }
                                              : {}),
                                      },
                                  }
                                : {})}
                            {...((detail) => (detail ? { detail } : {}))(
                                providerDetailProps(
                                    cloudProviders,
                                    cloudProvidersStore,
                                    cloudUsage,
                                    currentTime,
                                    props.externalLinkOpen,
                                ),
                            )}
                            onScopeChange={(scope) => cloudProvidersStore.listScopeUpdate(scope)}
                            onProviderOpen={(connectionId) =>
                                cloudProvidersStore.detailOpen(connectionId)
                            }
                            {...(cloudProviders.privateAllowed || cloudProviders.teamAllowed
                                ? {
                                      onAdd: () =>
                                          cloudProvidersStore.addOpen({
                                              to: cloudProviders.listScope,
                                          }),
                                  }
                                : {})}
                        />
                    ) : null}
                    {credentialImportStore ? (
                        <HappyAgentCredentialImport
                            open={credentialImport.open}
                            onOpen={() => credentialImportStore.dialogOpen()}
                            onClose={() => credentialImportStore.dialogClose()}
                            phase={credentialImport.phase}
                            rows={credentialImportRows(credentialImport)}
                            shellScanned={credentialImport.shellScanned}
                            teamAllowed={credentialImport.teamAllowed}
                            {...(credentialImport.error
                                ? { error: credentialImport.error.message }
                                : {})}
                            onScan={(options) => credentialImportStore.scanStart(options)}
                            onPickToggle={(id) => credentialImportStore.pickToggle(id)}
                            onPickScopeChange={(id, scope) =>
                                credentialImportStore.pickScopeUpdate(id, scope)
                            }
                            onImport={() => credentialImportStore.importSubmit()}
                        />
                    ) : null}
                    {/* Happy Cloud lists only what was added: its providers above, and
                        here the team's own endpoints, never its built-in catalog. */}
                    {happyCloud && !providers.providers.some((entry) => entry.custom) ? null : (
                        <HappyAgentProviderSettings
                            loading={providers.loading}
                            currentTime={currentTime}
                            {...(providers.providerDetail
                                ? { detail: providers.providerDetail.providerId }
                                : {})}
                            onDetailOpen={(providerId) =>
                                providersStore.providerDetailOpen(providerId)
                            }
                            onDetailClose={() => providersStore.providerDetailClose()}
                            // A Happy Cloud server keeps its own endpoints listed while switched off.
                            hideDisabled={!happyCloud}
                            onModelEnabledChange={(id, enabled) =>
                                happyAgentOnline()
                                    ? props.settings.modelEnabledUpdate(
                                          id as HappyAgentModelKey,
                                          enabled,
                                      )
                                    : undefined
                            }
                            onProviderEnabledChange={(id, enabled) => {
                                if (happyAgentOnline())
                                    providersStore.providerEnabledUpdate(id, enabled);
                            }}
                            onKeyAdd={(providerId, input) =>
                                providersStore.credentialAdd(providerId, input)
                            }
                            onKeyEnabledChange={(providerId, keyId, enabled) => {
                                if (happyAgentOnline())
                                    providersStore.credentialEnabledUpdate(
                                        providerId,
                                        keyId,
                                        enabled,
                                    );
                            }}
                            onKeyRemove={(providerId, keyId) => {
                                if (happyAgentOnline())
                                    providersStore.credentialRemove(providerId, keyId);
                            }}
                            {...(providers.customProvidersManageable
                                ? {
                                      onCustomProviderCreate: () => {
                                          if (happyAgentOnline())
                                              providersStore.customProviderCreateOpen();
                                      },
                                      onCustomProviderEdit: (providerId: string) => {
                                          if (!happyAgentOnline()) return;
                                          // The editor takes the details' place rather than stacking on them.
                                          providersStore.providerDetailClose();
                                          providersStore.customProviderEditOpen(providerId);
                                      },
                                  }
                                : {})}
                            providers={providerRows(
                                happyCloud
                                    ? providers.providers.filter((entry) => entry.custom)
                                    : providers.providers,
                                settings,
                                selection,
                                cloudProvidersStore !== undefined,
                                providerSignIn.accounts,
                                usage.providers,
                            )}
                            {...(providerSignIn.forbidden ||
                            (membersStore && !members.loading && !owner)
                                ? {
                                      signInLocked:
                                          "Only an owner of the server can change how accounts sign in.",
                                  }
                                : {})}
                            onSignIn={(providerId) => {
                                if (!happyAgentOnline()) return;
                                const live = providerSignIn.accounts.get(providerId)?.operation;
                                if (live?.status === "running" || live?.status === "waiting")
                                    providerSignInStore.signInDialogOpen(providerId);
                                else providerSignInStore.signInStart(providerId);
                            }}
                            {...(providerSignIn.signInDialog
                                ? ((account) =>
                                      account
                                          ? {
                                                signInDialog: providerSignInDialogProps(
                                                    account,
                                                    providerSignInStore,
                                                    happyAgentOnline,
                                                    props.externalLinkOpen,
                                                ),
                                            }
                                          : {})(
                                      providerSignIn.accounts.get(
                                          providerSignIn.signInDialog.providerId,
                                      ),
                                  )
                                : {})}
                            onTokenEditorOpen={(providerId) => {
                                if (happyAgentOnline())
                                    providerSignInStore.tokenEditorOpen(providerId);
                            }}
                            {...(providerSignIn.tokenEditor
                                ? {
                                      tokenEditor: {
                                          providerId: providerSignIn.tokenEditor.providerId,
                                          shell: navigator.platform.toLowerCase().startsWith("win")
                                              ? "powershell"
                                              : "posix",
                                          phase: providerSignIn.tokenEditor.saving
                                              ? "saving"
                                              : providerSignIn.tokenEditor.error
                                                ? "failed"
                                                : "idle",
                                          ...(providerSignIn.tokenEditor.error
                                              ? { error: providerSignIn.tokenEditor.error.message }
                                              : {}),
                                          onClose: () => providerSignInStore.tokenEditorClose(),
                                          onTokenSubmit: (token: string) => {
                                              if (happyAgentOnline())
                                                  providerSignInStore.tokenSave(token);
                                          },
                                      },
                                  }
                                : {})}
                            {...(providers.error ? { error: providers.error.message } : {})}
                            {...(providers.saveError
                                ? { saveError: providers.saveError.message }
                                : {})}
                            {...(unavailable === undefined ? {} : { unavailable })}
                        />
                    )}
                    <AppCustomProviderDialog snapshot={providers} store={providersStore} />
                </>
            ) : section === "plugins" ? (
                pluginsShown ? (
                    <HappyAgentPluginsSurface
                        embedded
                        policies={policies}
                        onExternalLinkOpen={props.externalLinkOpen ?? openExternalLink}
                        onPluginOpen={(pluginId) => props.onPluginOpen?.(pluginId)}
                        onPluginsOpen={() => props.onCategorySelect("plugins")}
                        {...(pluginOpen === undefined ? {} : { pluginId: pluginOpen })}
                        {...(genUiActionResults ? { genUiActionResults } : {})}
                        store={pluginsShown}
                    />
                ) : null
            ) : section === "repositories" ? (
                repositoriesShown ? (
                    <AppRepositoriesSettings
                        policies={policies}
                        {...(repositoryPluginsStore && props.onPluginOpen
                            ? { onPluginOpen: props.onPluginOpen }
                            : {})}
                        onSecretsOpen={() => props.onCategorySelect("secrets")}
                        plugins={repositoryPlugins}
                        snapshot={repositories}
                        store={repositoriesShown}
                    />
                ) : null
            ) : section === "policies" ? (
                policiesShown ? (
                    <AppPoliciesSettings
                        memberNames={memberNames(members)}
                        snapshot={policies}
                        store={policiesShown}
                    />
                ) : null
            ) : section === "administration" ? (
                owner && onboardingSettingsStore && onboardingSettings.available ? (
                    <AppOnboardingSettings
                        snapshot={onboardingSettings}
                        store={onboardingSettingsStore}
                    />
                ) : null
            ) : section === "payments" ? (
                paymentsStore ? (
                    <AppPaymentsSettings
                        // A desktop sends Stripe's pages to the system browser and
                        // reads again on focus; a browser tab goes there itself and
                        // comes back to this page.
                        target={
                            props.externalLinkOpen
                                ? { opens: "outside", open: props.externalLinkOpen }
                                : { opens: "here", open: (url) => window.location.assign(url) }
                        }
                        snapshot={payments}
                        store={paymentsStore}
                    />
                ) : null
            ) : section === "compute" ? (
                computerMonitorStore ? (
                    <AppSystemMonitorSettings store={computerMonitorStore} subject="computer" />
                ) : computeShown ? (
                    <AppComputeSettings
                        policies={policies}
                        {...(props.onComputerMonitorOpen && host?.session?.computerMonitor
                            ? { onMachineMonitorOpen: props.onComputerMonitorOpen }
                            : {})}
                        snapshot={compute}
                        store={computeShown}
                    />
                ) : null
            ) : section === "tunnels" ? (
                tunnelsShown ? (
                    <AppTunnelsSettings
                        onSecretOpen={(secretId) =>
                            props.onClusterSecretOpen
                                ? props.onClusterSecretOpen(secretId)
                                : props.onCategorySelect("secrets")
                        }
                        policies={policies}
                        snapshot={tunnels}
                        store={tunnelsShown}
                    />
                ) : null
            ) : section === "teams" ? (
                teamsShown ? (
                    <AppTeamsSettings
                        {...(host?.happyCloud &&
                        host.session?.userProfile &&
                        props.onUserProfileOpen
                            ? {
                                  onProfileOpen: (userId: string) =>
                                      props.onUserProfileOpen?.(host.id, userId),
                              }
                            : {})}
                        snapshot={teams}
                        store={teamsShown}
                    />
                ) : null
            ) : section === "danger" ? (
                owner && membersStore ? (
                    <HappyAgentDangerSettings
                        onDelete={(confirm) => membersStore.serverDelete(confirm)}
                        serverName={members.serverName}
                    />
                ) : null
            ) : section === "members" ? (
                membersShown ? (
                    <HappyAgentMembersSettings
                        {...(members.error ? { error: members.error.message } : {})}
                        inviteEmail={members.inviteEmail}
                        {...(members.inviteCreating
                            ? { inviteCreating: members.inviteCreating }
                            : {})}
                        {...(members.inviteNotice
                            ? { inviteNotice: inviteNoticeView(members, members.inviteNotice) }
                            : {})}
                        invites={members.invites.map((invite) => inviteRow(members, invite))}
                        loading={members.loading}
                        manage={members.manage}
                        members={members.members.map((member) => ({
                            id: member.id,
                            ...(member.userId === null ? {} : { userId: member.userId }),
                            name: member.name ?? "Someone who hasn't signed in yet",
                            ...(member.photo ? { imageUrl: member.photo.url } : {}),
                            teams: member.teams,
                            owner: member.owner,
                            ...ownerLockedOf(members, member),
                            joined: `Joined ${new Date(member.joinedAt).toLocaleDateString([], {
                                month: "short",
                                day: "numeric",
                            })}`,
                            self: member.self,
                            saving: member.saving,
                            ...(member.refusal ? { refusal: member.refusal.message } : {}),
                        }))}
                        onInviteNoticeDismiss={() => membersShown.inviteNoticeDismiss()}
                        onInviteEmailChange={(value) => membersShown.inviteEmailUpdate(value)}
                        onInviteEmailCreate={(grant) => membersShown.inviteEmailCreate(grant)}
                        onInviteLinkCreate={(grant) => membersShown.inviteLinkCreate(grant)}
                        onInviteResend={(inviteId) => membersShown.inviteResend(inviteId)}
                        onInviteRevoke={(inviteId) => membersShown.inviteRevoke(inviteId)}
                        onLeave={() => membersShown.serverLeave()}
                        {...(host?.happyCloud &&
                        host.session?.userProfile &&
                        props.onUserProfileOpen
                            ? {
                                  onProfileOpen: (userId: string) =>
                                      props.onUserProfileOpen?.(host.id, userId),
                              }
                            : {})}
                        onRemove={(memberId) => membersShown.memberRemove(memberId)}
                        onTeamsChange={(memberId, teams, owner) => {
                            const member = members.members.find((entry) => entry.id === memberId);
                            if (!member) return;
                            const teamsChanged =
                                teams.length !== member.teams.length ||
                                teams.some((id) => !member.teams.includes(id));
                            membersShown.memberUpdate(memberId, {
                                ...(teamsChanged ? { teams } : {}),
                                ...(owner === member.owner ? {} : { owner }),
                            });
                        }}
                        manageTeams={members.manageTeams}
                        owner={members.owner}
                        serverName={members.serverName}
                        teams={memberTeamChoices(members)}
                    />
                ) : (
                    <Banner tone="neutral" title="No members here">
                        Members belong to a Happy Cloud server. Open one to see who is on it.
                    </Banner>
                )
            ) : section === "system-monitor" && surfaces ? (
                <AppSystemMonitorSettings store={surfaces.machineMonitor()} />
            ) : section === "secrets" && happyCloud ? (
                <AppClusterSecretSettings
                    clock={sessionClock}
                    policies={policies}
                    {...(props.clusterSecretId === undefined
                        ? {}
                        : {
                              openSecretId: props.clusterSecretId,
                              onSecretClose: () => props.onCategorySelect("secrets"),
                          })}
                    snapshot={clusterSecrets}
                    store={clusterSecretsStore}
                    {...(unavailable === undefined ? {} : { unavailable })}
                />
            ) : section === "secrets" ? (
                <HappyAgentSecretSettings
                    loading={secrets.loading}
                    onSecretCreate={(input) =>
                        happyAgentOnline()
                            ? secretsStore.secretCreate(input)
                            : Promise.reject(
                                  new Error(unavailable ?? "The local Happy Agent is unavailable."),
                              )
                    }
                    secrets={secretRows(secrets.secrets)}
                    {...(secrets.error ? { error: secrets.error.message } : {})}
                    {...(unavailable === undefined ? {} : { unavailable })}
                />
            ) : section === "usage" ? (
                <HappyAgentUsageSettings
                    loading={usage.loading}
                    providers={usage.providers.map((entry) => {
                        const provider = catalog?.providers.find(
                            (candidate) => candidate.id === entry.providerId,
                        );
                        return {
                            ...entry,
                            name: providerAccountName(entry.providerId, provider?.name),
                            ...(provider === undefined
                                ? {}
                                : { typeName: happyAgentServiceName(provider.type) }),
                        };
                    })}
                    {...(clockStore ? { currentTime } : {})}
                    {...(usage.error ? { error: usage.error } : {})}
                    {...(dailyUsage.history ? { history: dailyUsage.history } : {})}
                    {...(usage.forbidden ? { forbidden: true } : {})}
                />
            ) : (
                <HappyAgentGeneralSettings
                    appearanceModes={props.appearance.supportedModes}
                    {...(props.appVersions || props.daemon || happyCloud
                        ? {
                              versions: {
                                  ...(props.appVersions?.renderer
                                      ? { renderer: props.appVersions.renderer }
                                      : {}),
                                  ...(props.appVersions?.native
                                      ? { native: props.appVersions.native }
                                      : {}),
                                  ...(props.appVersions?.onRendererReload
                                      ? { onRendererReload: props.appVersions.onRendererReload }
                                      : {}),
                                  ...(props.appVersions?.onNativeRestart
                                      ? { onNativeRestart: props.appVersions.onNativeRestart }
                                      : {}),
                                  serverLabel: happyCloud
                                      ? (host?.label ?? "Happy Cloud")
                                      : "This computer",
                                  ...(props.daemon
                                      ? {
                                            previewUpdatesEnabled: settings.previewUpdatesEnabled,
                                            onPreviewUpdatesChange:
                                                props.settings.previewUpdatesUpdate,
                                        }
                                      : {}),
                                  // A Happy Cloud server runs and updates its own
                                  // cluster; the agent on this computer is not it.
                                  ...(happyCloud
                                      ? {
                                            cluster: host?.version ? { version: host.version } : {},
                                        }
                                      : props.daemon
                                        ? {
                                              agent: daemonView,
                                              onAgentCheck: daemonStore.daemonCheck,
                                              onAgentRestart: daemonStore.daemonRestart,
                                              onAgentUpgrade: daemonStore.daemonUpgrade,
                                              onAgentVersionSelect: daemonStore.daemonVersionSelect,
                                          }
                                        : {}),
                              },
                          }
                        : {})}
                    appearance={appearance.mode}
                    {...(!happyCloud && defaultMenus
                        ? {
                              defaultModel: {
                                  ...happyAgentComposerModelControlProps(defaultMenus, {
                                      onModelChange: (next) => {
                                          const selected = catalog?.providers
                                              .flatMap((provider) => provider.models)
                                              .find((candidate) => candidate.id === next.modelId);
                                          if (!selected || !happyAgentOnline()) return;
                                          props.settings.defaultModelUpdate(next.modelId);
                                          props.settings.defaultEffortUpdate(
                                              next.effort ?? selected.defaultThinkingLevel,
                                          );
                                      },
                                      onEffortChange: (next) => {
                                          if (next && happyAgentOnline())
                                              props.settings.defaultEffortUpdate(next);
                                      },
                                  }),
                                  accountsReadOnly: true,
                              },
                          }
                        : {})}
                    newSessionStart={settings.newSessionStart}
                    {...(!happyCloud
                        ? {
                              onNewSessionStartChange: (start) => {
                                  if (happyAgentOnline())
                                      props.settings.newSessionStartUpdate(start);
                              },
                          }
                        : {})}
                    error={models.type === "error" ? models.error.message : undefined}
                    {...(props.usageAnalytics
                        ? {
                              usageAnalyticsEnabled: usageAnalytics.usageAnalyticsEnabled,
                              usageAnalyticsSaveFailed: usageAnalytics.usageAnalyticsSaveFailed,
                              onUsageAnalyticsChange: usageAnalyticsStore.usageAnalyticsUpdate,
                          }
                        : {})}
                    loading={models.type !== "ready" && models.type !== "error"}
                    onAppearanceChange={(mode) => props.appearance.appearanceSelect(mode)}
                    {...(props.statusBar
                        ? {
                              statusBar: {
                                  ...statusBar,
                                  onThemeShownChange: statusBarStore.themeShownUpdate,
                                  onKeepAwakeShownChange: statusBarStore.keepAwakeShownUpdate,
                              },
                          }
                        : {})}
                    {...(props.keepAwake
                        ? {
                              keepAwake: keepAwake.mode,
                              onKeepAwakeChange: keepAwakeStore.modeSelect,
                          }
                        : {})}
                    {...(props.attention && host
                        ? {
                              completionSound: happyAgentAttentionConnection(attention, host.id)
                                  .completionSound,
                              onCompletionSoundChange: (sound: HappyAgentCompletionSound) =>
                                  attentionStore.completionSoundUpdate(host.id, sound),
                              messageSound: happyAgentAttentionConnection(attention, host.id)
                                  .messageSound,
                              onMessageSoundChange: (sound: HappyAgentMessageSound) =>
                                  attentionStore.messageSoundUpdate(host.id, sound),
                          }
                        : {})}
                    {...(props.notifications
                        ? {
                              subtaskUnreadShown: notifications.subtaskUnreadShown,
                              onSubtaskUnreadShownChange:
                                  notificationsStore.subtaskUnreadShownUpdate,
                          }
                        : {})}
                    {...(props.notifications && props.platform === "desktop"
                        ? {
                              dockBadgeShown: notifications.dockBadgeShown,
                              onDockBadgeShownChange: notificationsStore.dockBadgeShownUpdate,
                          }
                        : {})}
                    onScrollbarVisibilityChange={(visibility) =>
                        props.appearance.scrollbarVisibilitySelect(visibility)
                    }
                    linkOpenPlacement={settings.linkOpenPlacement}
                    onLinkOpenPlacementChange={props.settings.linkOpenPlacementUpdate}
                    onTitleShimmerChange={(enabled) =>
                        titleShimmerStore.titleShimmerUpdate(enabled)
                    }
                    {...(!happyCloud && props.projectsVisibility && host
                        ? {
                              projectsHidden: projectsVisibilityConnection(
                                  projectsVisibility,
                                  host.id,
                              ).projectsHidden,
                              onProjectsHiddenChange: (hidden: boolean) =>
                                  projectsVisibilityStore.projectsHiddenUpdate(host.id, hidden),
                          }
                        : {})}
                    {...(defaultMenus ? { defaultAccessMenus: defaultMenus } : {})}
                    onPermissionModeChange={(mode) => {
                        if (happyAgentOnline()) props.settings.defaultPermissionModeUpdate(mode);
                    }}
                    scrollbarVisibility={appearance.scrollbarVisibility}
                    avatarsAnimated={appearance.avatarsAnimated}
                    onAvatarsAnimatedChange={(animated) =>
                        props.appearance.avatarsAnimatedUpdate(animated)
                    }
                    toolCallsGrouped={appearance.toolCallsGrouped}
                    onToolCallsGroupedChange={(grouped) =>
                        props.appearance.toolCallsGroupedUpdate(grouped)
                    }
                    titleShimmerEnabled={titleShimmer.titleShimmerEnabled}
                    {...(unavailable === undefined ? {} : { unavailable })}
                />
            )}
        </HappyAgentSettingsShell>
    );
    const content =
        section === "handbook" && handbook && host?.session ? (
            <AppHandbookSettings
                clock={host.session.clock}
                description={CATEGORY_DESCRIPTIONS.handbook ?? "Handbook"}
                handbook={handbook}
                {...(props.handbookItemId === undefined ? {} : { itemId: props.handbookItemId })}
                onItemOpen={(itemId) => props.onHandbookItemOpen?.(itemId)}
                shell={shell}
                {...(host.session.surfaces
                    ? { surfaceCatalog: host.session.surfaces.catalog() }
                    : {})}
                {...(host.session.team ? { team: host.session.team() } : {})}
                workspace={host.session.workspace}
            />
        ) : (
            page
        );
    return (
        <HappyAgentVersionProvider lastKnownVersion={host?.version}>
            {content}
        </HappyAgentVersionProvider>
    );
}

/** Every store snapshot Dev Tools prints, in the order the window reads them. */
function stateDocuments(snapshots: {
    readonly appearance: unknown;
    readonly cloud: unknown;
    readonly experiments: unknown;
    readonly happyIntegration: unknown;
    readonly instructions: unknown;
    readonly models: unknown;
    readonly profile: unknown;
    readonly providers: unknown;
    readonly secrets: unknown;
    readonly securityPolicy: unknown;
    readonly settings: unknown;
    readonly titleShimmer: unknown;
    readonly usage: unknown;
    readonly windowState: unknown;
}): readonly HappyAgentStateDocument[] {
    return [
        {
            description: "WorkOS account authentication",
            id: "cloud",
            label: "Cloud",
            value: stateText(snapshots.cloud),
        },
        {
            description: "The identity this machine authors work as",
            id: "profile",
            label: "Profile",
            value: stateText(snapshots.profile),
        },
        {
            description: "This Happy Agent's connection to Happy Mobile",
            id: "happy-integration",
            label: "Mobile integration",
            value: stateText(snapshots.happyIntegration),
        },
        {
            description: "Model providers and their saved configuration",
            id: "providers",
            label: "Providers",
            value: stateText(snapshots.providers),
        },
        {
            description: "Safe secret metadata; stored values never enter this snapshot",
            id: "secrets",
            label: "Secrets",
            value: stateText(snapshots.secrets),
        },
        {
            description: "The model catalog and what a new session starts on",
            id: "models",
            label: "Models",
            value: stateText(snapshots.models),
        },
        {
            description: "What each provider account's plan has spent",
            id: "usage",
            label: "Provider usage",
            value: stateText(snapshots.usage),
        },
        {
            description: "Defaults a new session starts with",
            id: "settings",
            label: "Settings",
            value: stateText(snapshots.settings),
        },
        {
            description: "Machine-wide AGENTS.md, as stored and as drafted",
            id: "instructions",
            label: "Instructions",
            value: stateText(snapshots.instructions),
        },
        {
            description: "Machine-wide SECURITY.md, as stored and as drafted",
            id: "security-policy",
            label: "Security policy",
            value: stateText(snapshots.securityPolicy),
        },
        {
            description: "Theme and scrollbar preferences for this window",
            id: "appearance",
            label: "Appearance",
            value: stateText(snapshots.appearance),
        },
        {
            description: "Whether unfinished features are offered",
            id: "experiments",
            label: "Experiments",
            value: stateText(snapshots.experiments),
        },
        {
            description: "Whether activity titles animate",
            id: "title-shimmer",
            label: "Title shimmer",
            value: stateText(snapshots.titleShimmer),
        },
        {
            description: "Full-screen and window chrome state",
            id: "window",
            label: "Window",
            value: stateText(snapshots.windowState),
        },
    ];
}

/**
 * One snapshot as text. A snapshot is an ordinary immutable value, but it may
 * carry the two shapes JSON has no notation for — a `Set`, a `Map` — and a
 * `UserError`, whose message is the whole point of it and which serializes to
 * `{}` untouched. Each is written out as itself so the printed value says what
 * the store actually holds.
 */
function stateText(snapshot: unknown): string {
    return JSON.stringify(snapshot, stateReplacer, 2) ?? String(snapshot);
}

function stateReplacer(_key: string, value: unknown): unknown {
    if (value instanceof Set) return [...value];
    if (value instanceof Map) return Object.fromEntries(value);
    if (value instanceof Error) return { message: value.message, name: value.name };
    return value;
}

/**
 * Where the daemon keeps its global instructions. The path is fixed by Happy Agent
 * itself and is shown rather than asked for, so it is plain what a save changes.
 */
const INSTRUCTIONS_PATH = "~/Happy/Config/AGENTS.md";
const SECURITY_POLICY_PATH = "~/Happy/Config/SECURITY.md";

const noSubscribe = () => () => undefined;
const autoJoinSettingsLoading: HappyAgentTaskSettingsSnapshot = { status: "loading" };
const autoJoinSettingsUnloaded = () => autoJoinSettingsLoading;

/** Why a connection's choices cannot be reached right now, said once above its rows. */
function entryUnavailable(entry: AppHappyAgentEntry): { readonly unavailable?: string } {
    if (!entry.session) return { unavailable: "This connection is unavailable." };
    const availability = happyAgentAvailabilityProject(entry.session.connection.get(), true, {
        status: entry.status,
        ...(entry.message === undefined ? {} : { message: entry.message }),
    });
    return availability.online === false
        ? { unavailable: availability.refusal ?? availability.message }
        : {};
}

const rufloSettingsLoading: HappyAgentRufloSettingsSnapshot = { status: "loading" };
const rufloSettingsUnloaded = () => rufloSettingsLoading;

/** Settings › Ruflo for one connection: its person's general switch and the limits it keeps. */
function AppHappyAgentRufloSettings(props: { readonly entry: AppHappyAgentEntry }) {
    const { entry } = props;
    const store = entry.session?.rufloSettings?.();
    const snapshot = useSyncExternalStore(
        store?.subscribe ?? noSubscribe,
        store?.get ?? rufloSettingsUnloaded,
        store?.get ?? rufloSettingsUnloaded,
    );
    const availability = entry.session
        ? happyAgentAvailabilityProject(entry.session.connection.get(), true, {
              status: entry.status,
              ...(entry.message === undefined ? {} : { message: entry.message }),
          })
        : undefined;
    const unavailable =
        availability?.online === false
            ? (availability.refusal ?? availability.message)
            : store === undefined
              ? "This connection is unavailable."
              : snapshot.status === "ready" && !snapshot.online
                ? "Reconnecting to this connection’s user settings."
                : undefined;
    const settings = snapshot.status === "ready" ? snapshot.settings : undefined;
    return (
        <HappyAgentRufloSettings
            status={snapshot.status}
            {...(settings === undefined ? {} : { enabled: settings.enabled })}
            maxAgents={settings?.maxAgents ?? HAPPY_AGENT_RUFLO_SETTINGS_DEFAULT.maxAgents}
            projectCount={settings?.projects.length ?? 0}
            saving={snapshot.status === "ready" && snapshot.saving}
            {...(snapshot.status !== "unsupported" && snapshot.error
                ? { error: snapshot.error.message }
                : {})}
            {...(snapshot.status === "ready" && snapshot.saveError
                ? { saveError: snapshot.saveError.message }
                : {})}
            {...(unavailable === undefined ? {} : { unavailable })}
            onEnabledChange={(enabled) => {
                if (availability?.online) store?.rufloEnabledUpdate(enabled);
            }}
        />
    );
}

/** Each connection owns one preference store and one coarse subscription while this page is open. */
function AppHappyAgentAutoJoinSettings(props: {
    readonly entry: AppHappyAgentEntry;
    readonly entity: "task" | "surface";
}) {
    const { entry } = props;
    const taskStore = props.entity === "task" ? entry.session?.taskSettings?.() : undefined;
    const surfaceStore =
        props.entity === "surface" ? entry.session?.surfaceSettings?.() : undefined;
    const store = taskStore ?? surfaceStore;
    const snapshot = useSyncExternalStore(
        store?.subscribe ?? noSubscribe,
        store?.get ?? autoJoinSettingsUnloaded,
        store?.get ?? autoJoinSettingsUnloaded,
    );
    const availability = entry.session
        ? happyAgentAvailabilityProject(entry.session.connection.get(), true, {
              status: entry.status,
              ...(entry.message === undefined ? {} : { message: entry.message }),
          })
        : undefined;
    const unavailable =
        availability?.online === false
            ? (availability.refusal ?? availability.message)
            : store === undefined
              ? "This connection is unavailable."
              : snapshot.status === "ready" && !snapshot.online
                ? "Reconnecting to this connection’s user settings."
                : undefined;
    const Settings = {
        task: HappyAgentTaskSettings,
        surface: HappyAgentSurfaceSettings,
    }[props.entity];
    return (
        <Settings
            connectionLabel={entry.label}
            status={
                props.entity === "surface" && entry.session && store === undefined
                    ? "unsupported"
                    : snapshot.status
            }
            autoJoinEnabled={snapshot.status === "ready" ? snapshot.autoJoinEnabled : undefined}
            saving={snapshot.status === "ready" && snapshot.saving}
            error={snapshot.status !== "unsupported" ? snapshot.error?.message : undefined}
            saveError={snapshot.status === "ready" ? snapshot.saveError?.message : undefined}
            unavailable={unavailable}
            onAutoJoinChange={(enabled) => {
                if (availability?.online) {
                    if (props.entity === "task") taskStore?.taskAutoJoinUpdate(enabled);
                    else surfaceStore?.surfaceAutoJoinUpdate(enabled);
                }
            }}
        />
    );
}
const changeTiersEmpty: HappyAgentChangeTiersSnapshot = { tiers: [] };
const changeTiersNone = (): HappyAgentChangeTiersSnapshot => changeTiersEmpty;

/**
 * The File tiers category: the window's one list of tiers, as cards. The tiers
 * are kept on this machine, so they stay editable while the host reconnects;
 * only a host with no workspace yet leaves nothing to edit.
 */
function fileTierSettings(
    snapshot: HappyAgentChangeTiersSnapshot,
    store: HappyAgentChangeTiersStore | undefined,
    unavailable: string | undefined,
) {
    return (
        <HappyAgentFileTierSettings
            canAdd={store !== undefined && snapshot.tiers.length < HAPPY_AGENT_CHANGE_TIERS_MAX}
            onTierAdd={() => store?.tierAdd()}
            onTierMove={(tierId, direction) => store?.tierMove(tierId, direction)}
            onTierNameChange={(tierId, name) => store?.tierNameUpdate(tierId, name)}
            onTierPatternsChange={(tierId, patterns) => store?.tierPatternsUpdate(tierId, patterns)}
            onTierRemove={(tierId) => store?.tierRemove(tierId)}
            tiers={snapshot.tiers.map((tier) => ({
                id: tier.id,
                name: tier.name,
                patterns: tier.patterns,
            }))}
            {...(store === undefined && unavailable !== undefined ? { unavailable } : {})}
        />
    );
}
const UNLOADED = { type: "loading" } as const;
const modelsUnloaded = () => UNLOADED;
/** Stands in while no Happy Agent on this machine is connected to read the time from. */
const clockStopped = () => 0;
const EMPTY_DEBUG_LOG: HappyAgentDebugLogSnapshot = { discardedEntries: 0, entries: [] };
const debugLogEmpty = () => EMPTY_DEBUG_LOG;
const debugStopped: AppHappyAgentDebugTargetSnapshot = { status: "stopped" };
const debugUnavailable: AppHappyAgentDebugSnapshot = {
    daemon: debugStopped,
    daemonConnected: false,
    loading: false,
    main: debugStopped,
    renderer: debugStopped,
    supported: false,
};
const debugStoreNoop: AppHappyAgentDebugStore = {
    diagnosticsWrite: async () => {
        throw new Error("Saving diagnostics needs the Electron desktop window.");
    },
    get: () => debugUnavailable,
    subscribe: noSubscribe,
    debugAllStart: () => undefined,
    debugAllStop: () => undefined,
    daemonInspectorStart: () => undefined,
    daemonInspectorStop: () => undefined,
    mainInspectorStart: () => undefined,
    mainInspectorStop: () => undefined,
    rendererInspectorStart: () => undefined,
    rendererInspectorStop: () => undefined,
};
const profilerUnavailable: AppHappyAgentProfilerSnapshot = {
    capabilities: {
        liveDebuggerAttach: false,
        nativeTrace: false,
        processMetrics: false,
        reactAttribution: false,
        reactDevtoolsProfiling: false,
        rendererMetrics: false,
    },
    status: "unavailable",
};
const profilerStoreNoop: AppHappyAgentProfilerStore = {
    get: () => profilerUnavailable,
    profilerStart: () => undefined,
    profilerStop: () => undefined,
    subscribe: noSubscribe,
};
const daemonUnavailable: AppHappyAgentDaemonSnapshot = {
    install: { phase: "idle" },
    managed: false,
    operation: "idle",
    runtime: "stopped",
    updateAvailable: false,
    versions: [],
};
const daemonStoreNoop: AppHappyAgentDaemonStore = {
    daemonCheck: () => undefined,
    daemonInstall: () => undefined,
    daemonInstallDismiss: () => undefined,
    daemonInstallKill: () => undefined,
    daemonRestart: () => undefined,
    daemonUpgrade: () => undefined,
    daemonVersionSelect: () => undefined,
    get: () => daemonUnavailable,
    subscribe: noSubscribe,
};

const usageOpenSubscribes = new WeakMap<
    HappyAgentProviderUsageStore,
    (listener: () => void) => () => void
>();

/**
 * Subscribes the Usage category to the store and asks the daemon to read again
 * every account it last read a while ago, once each time the category opens.
 * The category shows token counts, so it follows them while open.
 * Identity contract: one function per store, so React keeps the subscription
 * (and sends no second request) for as long as the category stays open.
 */
function usageOpenSubscribe(
    store: HappyAgentProviderUsageStore,
): (listener: () => void) => () => void {
    let subscribe = usageOpenSubscribes.get(store);
    if (subscribe === undefined) {
        subscribe = (listener) => {
            const release = store.subscribe(listener);
            const tokensRelease = store.tokensFollow();
            store.usageRefresh();
            return () => {
                tokensRelease();
                release();
            };
        };
        usageOpenSubscribes.set(store, subscribe);
    }
    return subscribe;
}

const INSTRUCTIONS_UNAVAILABLE: HappyAgentInstructionsSnapshot = {
    access: "unknown",
    stored: { type: "unloaded" },
    draft: "",
    dirty: false,
    bytes: 0,
    saving: false,
};
/** Stands in while no Happy Agent on this machine is connected to read them from. */
const instructionsUnavailable = () => INSTRUCTIONS_UNAVAILABLE;
const SECURITY_POLICY_UNAVAILABLE: HappyAgentSecurityPolicySnapshot = INSTRUCTIONS_UNAVAILABLE;
const securityPolicyUnavailable = () => SECURITY_POLICY_UNAVAILABLE;

function documentError(
    store: { get(): HappyAgentInstructionsSnapshot } | undefined,
    snapshot: HappyAgentInstructionsSnapshot,
): string | undefined {
    return store === undefined
        ? "This window is not connected to a Happy Agent on this machine."
        : snapshot.stored.type === "error"
          ? snapshot.stored.error.message
          : undefined;
}

function documentLoading(
    store: { get(): HappyAgentInstructionsSnapshot } | undefined,
    snapshot: HappyAgentInstructionsSnapshot,
): boolean {
    return (
        store !== undefined && snapshot.stored.type !== "ready" && snapshot.stored.type !== "error"
    );
}

/**
 * Happy Cloud's keys and sign-ins are listed and added under AI providers, so
 * the cards here keep only the keys of the team's own providers.
 */
function providerRows(
    providers: readonly HappyAgentProviderEntry[],
    settings: HappyAgentSettingsSnapshot,
    selection: { readonly providerId: string; readonly modelId: string } | undefined,
    aiProviders: boolean,
    signIns: ReadonlyMap<string, HappyAgentProviderSignInAccount>,
    usage: readonly HappyAgentProviderUsageEntry[],
): readonly HappyAgentProviderRow[] {
    const usageOf = new Map(usage.map((entry) => [entry.providerId, entry]));
    return providers.map((entry) => {
        const provider: HappyAgentProviderEntry =
            aiProviders && !entry.custom
                ? (({ credentials: _credentials, ...rest }) => rest)(entry)
                : entry;
        const row = providerRow(provider, settings, selection);
        const signIn = signIns.get(provider.id);
        const account = providerAccountRow(provider, signIn, usageOf.get(provider.id));
        return {
            ...row,
            ...account,
            ...(signIn ? { signIn: providerSignInRow(signIn) } : {}),
        };
    });
}

/** The vendor mark a provider type wears, where it is one vendor's account. */
const PROVIDER_MARKS: Readonly<Record<string, "openai" | "claude" | "grok">> = {
    codex: "openai",
    openai: "openai",
    claude: "claude",
    "claude-code": "claude",
    claude_code: "claude",
    grok: "grok",
    xai: "grok",
};

/** The service types whose accounts the list words by how their login is doing. */
const ACCOUNT_TYPES: ReadonlySet<string> = new Set(["codex", "claude", "grok"]);

/**
 * A Codex, Claude, or Grok account's mark, plan, and how it has been doing,
 * from its usage entry. Any other provider only takes its vendor's mark.
 */
function providerAccountRow(
    provider: HappyAgentProviderEntry,
    signIn: HappyAgentProviderSignInAccount | undefined,
    usage: HappyAgentProviderUsageEntry | undefined,
): Pick<HappyAgentProviderRow, "mark" | "plan" | "activity"> {
    const mark = PROVIDER_MARKS[provider.type];
    const plan = usage?.usage?.planName ?? signIn?.account?.plan ?? undefined;
    return {
        ...(mark ? { mark } : {}),
        ...(plan ? { plan } : {}),
        ...(ACCOUNT_TYPES.has(provider.type) && provider.poolMembers === undefined
            ? {
                  activity: {
                      ...(usage?.signIn ? { signIn: usage.signIn } : {}),
                      ...(signIn?.credential.source === "system" ? { systemLogin: true } : {}),
                      ...(usage?.lastUsedAt === undefined ? {} : { lastUsedAt: usage.lastUsedAt }),
                      ...(usage?.login === undefined ? {} : { login: usage.login }),
                      ...(usage?.refreshedAt === undefined ? {} : { checkedAt: usage.refreshedAt }),
                  },
              }
            : {}),
    };
}

/** One account's credential and sign-in, as its provider card shows them. */
function providerSignInRow(account: HappyAgentProviderSignInAccount): HappyAgentProviderSignInRow {
    const status = account.operation?.status;
    return {
        cli: account.cli,
        source: account.credential.source,
        ...providerSignedInAs(account),
        methods: account.methods,
        acceptsToken: account.credential.acceptsToken,
        installed: account.installed !== false,
        ...(status === "running" || status === "waiting" ? { running: true } : {}),
    };
}

/** The account Happy signed in, worded "email · plan", when the vendor said. */
function providerSignedInAs(account: HappyAgentProviderSignInAccount): { account?: string } {
    const signedIn =
        account.credential.source === "internal" && account.account
            ? [account.account.email, account.account.plan].filter(Boolean).join(" · ")
            : "";
    return signedIn ? { account: signedIn } : {};
}

/** The sign-in dialog of one account, from where its sign-in stands. */
function providerSignInDialogProps(
    account: HappyAgentProviderSignInAccount,
    store: HappyAgentProviderSignInStore,
    online: () => boolean,
    externalLinkOpen: ((url: string) => void) | undefined,
): HappyAgentProviderSignInDialogProps {
    const operation = account.operation;
    const live = operation?.status === "running" || operation?.status === "waiting";
    const flow: HappyAgentProviderSignInDialogProps["flow"] =
        live && operation.authorization
            ? {
                  kind: "waiting",
                  method: operation.authorization.method,
                  url: operation.authorization.url,
                  ...(operation.authorization.userCode
                      ? { userCode: operation.authorization.userCode }
                      : {}),
                  acceptsCode: operation.authorization.acceptsCode,
                  openedByProgram: operation.authorization.openedByProgram,
              }
            : live || account.request === "start"
              ? { kind: "starting" }
              : account.outcomeShown && operation?.status === "succeeded"
                ? { kind: "succeeded" }
                : account.outcomeShown && operation?.status === "failed"
                  ? {
                        kind: "failed",
                        failure:
                            operation.error?.code === "expired" ||
                            operation.error?.code === "save_failed"
                                ? operation.error.code
                                : "failed",
                        message: operation.error?.message || operation.message,
                    }
                  : undefined;
    return {
        providerId: account.providerId,
        cli: account.cli,
        methods: account.methods,
        ...(flow ? { flow } : {}),
        ...providerSignedInAs(account),
        ...(account.request ? { busy: account.request } : {}),
        ...(account.error ? { error: account.error.message } : {}),
        onClose: () => store.signInDialogClose(),
        onStart: (method) => {
            if (online()) store.signInStart(account.providerId, method);
        },
        onCodeSubmit: (code) => {
            if (online()) store.signInCodeSubmit(account.providerId, code);
        },
        ...(externalLinkOpen ? { onExternalOpen: externalLinkOpen } : {}),
    };
}

function providerRow(
    provider: HappyAgentProviderEntry,
    settings: HappyAgentSettingsSnapshot,
    selection: { readonly providerId: string; readonly modelId: string } | undefined,
): HappyAgentProviderRow {
    return {
        enabled: provider.enabled,
        id: provider.id,
        models: provider.models.map((model) => ({
            contextWindow: model.contextWindow,
            efforts: model.thinkingLevels.map(happyAgentThinkingLabel),
            enabled: !settings.disabledModels.has(happyAgentModelKey(provider.id, model.id)),
            id: happyAgentModelKey(provider.id, model.id),
            isDefault: provider.id === selection?.providerId && model.id === selection.modelId,
            modelId: model.id,
            name: model.name,
        })),
        name: providerAccountName(provider.id, provider.name),
        ...providerTypeName(provider),
        saving: provider.saving,
        serviceTiers: [
            ...new Set(
                provider.models.flatMap((model) =>
                    model.serviceTierOptions
                        .filter((option) => option.id !== null)
                        .map((option) => option.label),
                ),
            ),
        ],
        status: provider.disabledReason ?? "ready",
        ...(provider.custom ? { custom: { protocol: provider.custom.protocol } } : {}),
        ...(provider.credentials
            ? {
                  keys: {
                      addable: provider.credentials.keyed,
                      source: provider.credentials.source,
                      list: provider.credentials.list.map((credential) => ({
                          id: credential.id,
                          label: credential.label,
                          enabled: credential.enabled,
                          state: credential.state,
                          ...(credential.coolingUntil === null
                              ? {}
                              : {
                                    coolingUntil: new Date(
                                        credential.coolingUntil,
                                    ).toLocaleTimeString([], {
                                        hour: "numeric",
                                        minute: "2-digit",
                                    }),
                                }),
                          saving: provider.credentials?.saving.has(credential.id) === true,
                      })),
                  },
              }
            : {}),
    };
}

const CLOUD_VENDOR_NAMES: Readonly<Record<string, string>> = {
    openai: "OpenAI",
    anthropic: "Anthropic",
    codex: "ChatGPT",
    "claude-code": "Claude",
    grok: "Grok",
    bedrock: "Amazon Bedrock",
};

const CLOUD_KIND_NAMES = {
    api_key: "API key",
    aws_keys: "AWS keys",
    oauth: "Subscription",
    oauth_token: "Setup token",
} as const;

function cloudVendorName(vendor: string): string {
    return CLOUD_VENDOR_NAMES[vendor] ?? vendor;
}

/** The tile each Happy Cloud vendor wears: its own mark, or a glyph where it has none. */
const CLOUD_VENDOR_TILES: Readonly<Record<string, IconTileProps>> = {
    openai: { mark: "openai", tone: "green" },
    codex: { mark: "openai", tone: "green" },
    anthropic: { mark: "claude", tone: "orange" },
    "claude-code": { mark: "claude", tone: "orange" },
    grok: { mark: "grok", tone: "gray" },
    antigravity: { mark: "gemini", tone: "blue" },
    bedrock: { ionicon: "cloud-outline", tone: "orange" },
};

/**
 * A connection's tile: its one vendor's, from the team connection's own ID
 * or the credentials it holds; a person for the reader's mixed account, and
 * a stack for a named provider of several vendors or none yet.
 */
function cloudConnectionTile(connection: HappyAgentCloudConnection): IconTileProps {
    const own = CLOUD_VENDOR_TILES[connection.id];
    if (own) return own;
    const vendors = new Set(
        (connection.credentials?.map((credential) => credential.vendor) ?? connection.vendors).map(
            (vendor) => CLOUD_VENDOR_TILES[vendor]?.mark ?? vendor,
        ),
    );
    const only = vendors.size === 1 ? [...vendors][0] : undefined;
    const tile = only
        ? Object.values(CLOUD_VENDOR_TILES).find((entry) => (entry.mark ?? "") === only)
        : undefined;
    if (tile) return tile;
    return connection.id === "private"
        ? { ionicon: "person-outline", tone: "blue" }
        : { ionicon: "layers-outline", tone: "indigo" };
}

function tokensText(count: number): string {
    return count === 1 ? "1 token" : `${String(count)} tokens`;
}

/** A vendor's plan as the account's line names it: `pro` reads "Pro". */
function cloudPlanName(plan: string): string {
    return plan.length === 0 ? plan : `${plan[0]!.toUpperCase()}${plan.slice(1)}`;
}

/**
 * Each Happy Cloud provider's pool as Inference's head sums it up, in the
 * providers list's order and whoever's it is. A provider with fewer than two
 * metered accounts has no pool to speak of, as in its sheet.
 */
function cloudUsagePools(
    snapshot: HappyAgentCloudProvidersSnapshot,
    usage: HappyAgentCloudUsageSnapshot,
): readonly HappyAgentAiProviderPool[] {
    return snapshot.connections.flatMap((connection) => {
        const pool = usage.readings.get(connection.id)?.usage?.pool;
        if (!pool || pool.accounts < 2) return [];
        return [
            {
                id: connection.id,
                name: connection.name,
                tile: cloudConnectionTile(connection),
                utilization: pool.utilization,
                detail: happyAgentCloudPoolDetail(pool),
            },
        ];
    });
}

/**
 * One provider row: how many tokens, how much of its pool is used where the
 * server read any, and whether one needs attention or none serves.
 */
function cloudProviderRow(
    connection: HappyAgentCloudConnection,
    usage: HappyAgentCloudUsageReading["usage"] | undefined,
): HappyAgentAiProviderRow {
    const credentials = connection.credentials ?? [];
    const invalid = credentials.some((credential) => credential.state === "invalid");
    const pool = usage?.pool;
    const tokens = pool
        ? `${tokensText(connection.credentialCount)} · ${String(Math.round(pool.utilization))}% used`
        : tokensText(connection.credentialCount);
    return {
        id: connection.id,
        name: connection.name,
        tile: cloudConnectionTile(connection),
        meta: invalid
            ? `${tokens} · Needs attention`
            : connection.credentialCount === 0
              ? "No tokens yet"
              : connection.enabled
                ? tokens
                : `${tokens} · Not serving`,
        tone: invalid ? "danger" : connection.enabled ? "ok" : "off",
    };
}

/** The providers of the scope the list shows: only what the team or reader added. */
function cloudProviderRows(
    snapshot: HappyAgentCloudProvidersSnapshot,
    usage: HappyAgentCloudUsageSnapshot,
): readonly HappyAgentAiProviderRow[] {
    return snapshot.connections
        .filter((connection) => connection.scope === snapshot.listScope)
        .map((connection) =>
            cloudProviderRow(connection, usage.readings.get(connection.id)?.usage),
        );
}

/**
 * Where and how an API key connects, for its row: its own endpoint or the
 * vendor's, its auth and its headers' names, where this server lets a key
 * name an endpoint.
 */
function cloudCredentialConnection(
    snapshot: HappyAgentCloudProvidersSnapshot,
    credential: HappyAgentCloudCredential,
): Pick<HappyAgentAiProviderCredentialRow, "connection"> {
    const vendor = happyAgentCloudCredentialEndpointVendor(credential);
    if (!snapshot.endpoints || !vendor) return {};
    return {
        connection: {
            vendor: HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS[vendor],
            ...(credential.baseUrl === undefined ? {} : { url: credential.baseUrl }),
            auth: credential.auth ?? "default",
            headerNames: credential.headerNames ?? [],
        },
    };
}

/** The sheet of the provider that is open, while it is listed. */
function providerDetailProps(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    cloudUsage: HappyAgentCloudUsageSnapshot,
    currentTime: number,
    externalLinkOpen: ((url: string) => void) | undefined,
): HappyAgentAiProviderSheetProps | undefined {
    const detail = snapshot.detail;
    const connection = detail
        ? snapshot.connections.find((candidate) => candidate.id === detail.connectionId)
        : undefined;
    if (!detail || !connection) return undefined;
    const allowed = connection.scope === "team" ? snapshot.teamAllowed : snapshot.privateAllowed;
    const editable = allowed && connection.credentials !== undefined;
    const add = snapshot.add?.anchor?.connectionId === connection.id ? snapshot.add : undefined;
    const usage = cloudUsage.readings.get(connection.id)?.usage;
    const now = currentTime > 0 ? currentTime : (usage?.sampledAt ?? 0);
    return {
        name: connection.name,
        tile: cloudConnectionTile(connection),
        meta: `${connection.scope === "team" ? "Team" : "Personal"} · ${tokensText(connection.credentialCount)}`,
        ...(usage?.pool && usage.pool.accounts >= 2 ? { pool: usage.pool } : {}),
        ...(now > 0 ? { now } : {}),
        ...(connection.credentials
            ? {
                  credentials: connection.credentials.map((credential) => {
                      const read = usage?.accounts.find((account) => account.id === credential.id);
                      const kind =
                          credential.reason === "signin_missing"
                              ? "Signed out"
                              : CLOUD_KIND_NAMES[credential.kind];
                      return {
                          id: credential.id,
                          label: credential.label,
                          meta: [
                              cloudVendorName(credential.vendor),
                              kind,
                              ...(read?.plan ? [cloudPlanName(read.plan)] : []),
                          ].join(" · "),
                          enabled: credential.enabled,
                          state: credential.state,
                          ...(credential.coolingUntil === null
                              ? {}
                              : {
                                    coolingUntil: new Date(
                                        credential.coolingUntil,
                                    ).toLocaleTimeString([], {
                                        hour: "numeric",
                                        minute: "2-digit",
                                    }),
                                }),
                          ...(snapshot.credentialsSaving.has(credential.id)
                              ? { saving: true }
                              : {}),
                          ...(happyAgentCloudCredentialReplaceable(credential)
                              ? { replaceWith: credential.kind === "api_key" ? "key" : "token" }
                              : {}),
                          ...cloudCredentialConnection(snapshot, credential),
                          ...(credential.kind === "oauth" &&
                          ((credential.vendor === "codex" && snapshot.signIns.has("codex")) ||
                              (credential.vendor === "claude-code" &&
                                  snapshot.signIns.has("claude")))
                              ? { reauth: true }
                              : {}),
                          ...(read && read.windows.length > 0 ? { windows: read.windows } : {}),
                      } satisfies HappyAgentAiProviderCredentialRow;
                  }),
              }
            : {
                  credentialsHidden: "Only those who manage the server's providers see its tokens.",
              }),
        editable,
        ...(detail.action ? { action: detail.action } : {}),
        ...(detail.phase === "busy" ? { busy: true } : {}),
        ...(detail.error ? { error: detail.error } : {}),
        ...(add
            ? {
                  add: {
                      ...(add.anchor?.credentialId === undefined
                          ? {}
                          : { credentialId: add.anchor.credentialId }),
                      form: providerAddFormProps(snapshot, store, externalLinkOpen),
                      onClose: () => store.addClose(),
                  },
              }
            : {}),
        onClose: () => store.detailClose(),
        onCredentialEnabledChange: (credentialId, enabled) =>
            store.credentialEnabledUpdate(connection.id, credentialId, enabled),
        onCredentialRenameOpen: (credentialId) => store.credentialRenameOpen(credentialId),
        onCredentialReplaceOpen: (credentialId) => store.credentialReplaceOpen(credentialId),
        onCredentialRemoveOpen: (credentialId) => store.credentialRemoveOpen(credentialId),
        onCredentialReauth: (credentialId) => store.credentialReauthStart(credentialId),
        onActionCancel: () => store.detailActionCancel(),
        onCredentialLabelSave: (label) => store.credentialLabelSave(label),
        onCredentialSecretSave: (secret) => store.credentialSecretSave(secret),
        onCredentialConnectionOpen: (credentialId) => store.credentialConnectionOpen(credentialId),
        onCredentialConnectionSave: (change) => store.credentialConnectionSave(change),
        onCredentialRemove: (credentialId) => store.credentialRemove(connection.id, credentialId),
        ...(editable ? { onAdd: () => store.credentialAddOpen() } : {}),
        ...(editable && happyAgentCloudConnectionNamed(connection)
            ? { onRename: () => store.connectionRenameOpen() }
            : {}),
        onNameSave: (name) => store.connectionNameSave(name),
    };
}

/** The token form's props from the AI providers store, while an add is open. */
function providerAddFormProps(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    externalLinkOpen: ((url: string) => void) | undefined,
): HappyAgentProviderAddFormProps {
    const add = snapshot.add!;
    const labelPlaceholder = happyAgentCloudProviderAddLabelDefault(add.flow);
    return {
        flows: happyAgentCloudProviderAddFlows(snapshot),
        flow: add.flow,
        label: add.label,
        ...(labelPlaceholder === undefined ? {} : { labelPlaceholder }),
        phase: add.phase,
        ...(add.signIn ? { signIn: add.signIn } : {}),
        ...(add.error ? { error: add.error } : {}),
        teamRoutingEditable: snapshot.teamAllowed,
        endpoints: snapshot.endpoints,
        endpoint: add.endpoint,
        auth: add.auth,
        onFlowSelect: (flow) => store.addFlowSelect(flow),
        onLabelChange: (label) => store.addLabelUpdate(label),
        onEndpointChange: (endpoint) => store.addEndpointUpdate(endpoint),
        onAuthChange: (auth) => store.addAuthUpdate(auth),
        onApiKeySubmit: (secret, options) => store.apiKeySubmit(secret, options),
        onAwsKeysSubmit: (input) => store.awsKeysSubmit(input),
        onSetupTokenSubmit: (token) => store.setupTokenSubmit(token),
        onSignInStart: () => store.signInStart(),
        onSignInCodeSubmit: (code) => store.signInCodeSubmit(code),
        ...(externalLinkOpen ? { onExternalOpen: externalLinkOpen } : {}),
    };
}

/** The add dialog's props from the AI providers store. */
function providerAddProps(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    externalLinkOpen: ((url: string) => void) | undefined,
): HappyAgentProviderAddDialogProps {
    const add = snapshot.add!;
    return {
        ...providerAddFormProps(snapshot, store, externalLinkOpen),
        to: add.to,
        scopeChoice:
            snapshot.privateAllowed &&
            snapshot.teamAllowed &&
            !happyAgentCloudProviderAddTeamOnly(add.flow),
        destinations: happyAgentCloudProviderAddOptions(snapshot.connections, add.flow, add.to).map(
            (option) => ({ id: option.connectionId, name: option.name }),
        ),
        destination:
            add.destination.kind === "new"
                ? add.destination
                : { kind: "existing", id: add.destination.connectionId },
        newAllowed: happyAgentCloudProviderAddNewAllowed(add.flow),
        teamOnly: happyAgentCloudProviderAddTeamOnly(add.flow),
        ...(add.done === undefined ? {} : { done: add.done }),
        onClose: () => store.addClose(),
        onScopeChange: (to) => store.addScopeUpdate(to),
        onDestinationSelect: (id) => store.addDestinationSelect(id),
        onDestinationNewSelect: () => store.addDestinationNewSelect(),
        onDestinationNameChange: (name) => store.addDestinationNameUpdate(name),
    };
}

/**
 * The team's own provider being added or edited, over whichever surface
 * opened it: Settings › Inference, or onboarding's AI step.
 */
export function AppCustomProviderDialog(props: {
    readonly snapshot: HappyAgentProvidersSnapshot;
    readonly store: HappyAgentProvidersStore;
}) {
    const { snapshot: providers, store: providersStore } = props;
    if (!providers.customProviderEditor) return null;
    return (
        <HappyAgentCustomProviderDialog
            {...customProviderDialogValues(providers.customProviderEditor)}
            onClose={() => providersStore.customProviderEditorClose()}
            onSave={(values) =>
                providersStore.customProviderSave(values.providerId, {
                    name: values.name,
                    baseUrl: values.baseUrl,
                    protocol: values.protocol,
                    promptCacheKey: values.promptCacheKey,
                    models: values.models.map((model) => ({
                        id: model.id,
                        name: model.name,
                        contextWindow: model.contextWindow,
                        inputTypes: model.images ? ["text", "image"] : ["text"],
                    })),
                    ...(values.apiKey ? { apiKey: values.apiKey } : {}),
                })
            }
            {...(providers.customProviderEditor.providerId === undefined
                ? {}
                : {
                      onRemove: () => {
                          const providerId = providers.customProviderEditor?.providerId;
                          if (providerId !== undefined)
                              providersStore.customProviderRemove(providerId);
                      },
                  })}
        />
    );
}

/** The open provider dialog's state, as the dialog takes it. */
function customProviderDialogValues(
    editor: HappyAgentCustomProviderEditor,
): Omit<HappyAgentCustomProviderDialogProps, "onSave" | "onRemove" | "onClose"> {
    const definition = editor.definition;
    return {
        loading: editor.loading,
        saving: editor.saving,
        removing: editor.removing,
        ...(editor.providerId === undefined ? {} : { providerId: editor.providerId }),
        ...(editor.error ? { error: editor.error.message } : {}),
        ...(definition
            ? {
                  values: {
                      providerId: definition.providerId,
                      name: definition.name,
                      baseUrl: definition.baseUrl,
                      protocol: definition.protocol,
                      promptCacheKey: definition.promptCacheKey,
                      models: definition.models.map((model) => ({
                          id: model.id,
                          name: model.name,
                          contextWindow: model.contextWindow,
                          images: model.inputTypes.includes("image"),
                      })),
                  },
              }
            : {}),
    };
}

/** Safe secret metadata with its timestamp localized for the settings list. */
function secretRows(secrets: readonly HappyAgentSecret[]): readonly HappyAgentSecretRow[] {
    return secrets.map((secret) => ({
        availableToAgents: secret.availableToAgents,
        description: secret.description,
        environmentVariables: secret.environmentVariables,
        id: secret.id,
        managed: secret.managed,
        updatedAt: new Intl.DateTimeFormat(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
        }).format(new Date(secret.updatedAt)),
    }));
}

/** What Import lists: each found credential with its pick or how its import ended. */
function credentialImportRows(
    snapshot: HappyAgentCredentialImportSnapshot,
): HappyAgentCredentialImportRow[] {
    return snapshot.found.map((entry): HappyAgentCredentialImportRow => {
        const base = {
            id: entry.id,
            vendorName: entry.vendorName,
            label: entry.label,
            source: entry.source,
            ...(entry.account === undefined ? {} : { account: entry.account }),
        };
        if (entry.use.kind === "unsupported")
            return { ...base, use: "unsupported", reason: entry.use.reason };
        const picked = snapshot.picked.get(entry.id);
        const result = snapshot.results.get(entry.id);
        return {
            ...base,
            use: "import",
            subscription: entry.use.subscription,
            ...(entry.masked === undefined ? {} : { masked: entry.masked }),
            ...(picked === undefined ? {} : { picked }),
            ...(result === undefined
                ? {}
                : {
                      result: result.ok
                          ? { ok: true, duplicate: result.duplicate }
                          : { ok: false, message: result.message },
                  }),
        };
    });
}

/** The service named beside a provider, unless its own name already says it. */
function providerTypeName(provider: HappyAgentProviderEntry): { typeName?: string } {
    const typeName = happyAgentProviderServiceName(
        provider.type,
        providerAccountName(provider.id, provider.name),
    );
    return typeName === undefined ? {} : { typeName };
}

/** "Owner · Design, Finance", or "Member" for an invite into no team of the server's own. */
function grantText(members: HappyAgentMembersSnapshot, grant: HappyAgentInviteGrant): string {
    const names = grant.teams.map((id) => members.teams.find((team) => team.id === id)?.name ?? id);
    return [
        ...(grant.owner ? ["Owner"] : []),
        ...(names.length > 0 ? [names.join(", ")] : grant.owner ? [] : ["Member"]),
    ].join(" · ");
}

/**
 * The server's own teams people are put in, each locked where the reader
 * doesn't hold everything it gives (docs/teams.md 3.5).
 */
/** The names of the people on the team, by user ID, for who changed something. */
function memberNames(members: HappyAgentMembersSnapshot): ReadonlyMap<string, string> {
    const names = new Map<string, string>();
    for (const member of members.members)
        if (member.userId !== null && member.name !== null) names.set(member.userId, member.name);
    return names;
}

function memberTeamChoices(members: HappyAgentMembersSnapshot): HappyAgentTeamChoiceRow[] {
    return members.teams
        .filter((team) => team.kind === "custom")
        .map((team) => {
            const holds = happyCloudTeamsHolds(
                members,
                happyCloudTeamGives(members.teams, [], team.id),
            );
            return {
                id: team.id,
                name: team.name,
                color: team.color,
                ...(team.image ? { imageUrl: team.image.url } : {}),
                ...(team.description ? { detail: team.description } : {}),
                ...(holds ? {} : { locked: "It gives what you don't hold." }),
            };
        });
}

/** Why the reader can't change someone's owner flag, if they can't. */
function ownerLockedOf(
    members: HappyAgentMembersSnapshot,
    member: HappyAgentMember,
): { ownerLocked?: string } {
    if (!members.owner) return { ownerLocked: "Only an owner gives or takes the owner flag." };
    const owners = members.members.filter((entry) => entry.owner).length;
    return member.owner && owners <= 1
        ? { ownerLocked: "The server needs another owner first." }
        : {};
}

/** "Expires in 3 days", "Expires in 5 hours" or "Expires soon". */
function expiresText(expiresAt: number): string {
    const hours = Math.floor((expiresAt - Date.now()) / 3_600_000);
    if (hours >= 48) return `Expires in ${String(Math.floor(hours / 24))} days`;
    if (hours >= 2) return `Expires in ${String(hours)} hours`;
    return "Expires soon";
}

/** "Nov 8". */
function dayText(at: number): string {
    return new Date(at).toLocaleDateString([], { month: "short", day: "numeric" });
}

/** "just now", "12 min ago", "5 hours ago", or the day for anything older. */
function agoText(at: number): string {
    const minutes = Math.floor((Date.now() - at) / 60_000);
    if (minutes < 1) return "just now";
    if (minutes < 60) return `${String(minutes)} min ago`;
    if (minutes < 120) return "an hour ago";
    if (minutes < 24 * 60) return `${String(Math.floor(minutes / 60))} hours ago`;
    return `on ${dayText(at)}`;
}

/** A member's name by account, or a neutral word for someone no longer listed. */
function memberNameOf(members: HappyAgentMembersSnapshot, accountId: string): string {
    return members.members.find((member) => member.id === accountId)?.name ?? "Someone";
}

/** Whether an email went out too recently for the server to send it again. */
function inviteResendWaiting(invite: HappyAgentInvite): boolean {
    // The members store re-reads every few seconds while this is on screen,
    // and each read renders again, so the wait ends without a timer here.
    return (
        invite.lastSentAt !== null &&
        Date.now() - invite.lastSentAt < HAPPY_AGENT_INVITE_RESEND_COOLDOWN_MS
    );
}

function inviteRow(
    members: HappyAgentMembersSnapshot,
    invite: HappyAgentInvite,
): HappyAgentInviteRow {
    const pending = invite.status === "pending";
    const waiting = pending && invite.type === "email" && inviteResendWaiting(invite);
    const uses =
        invite.type === "email"
            ? undefined
            : invite.maxUses !== null
              ? `Used ${String(invite.uses)} of ${String(invite.maxUses)}`
              : invite.uses === 0
                ? undefined
                : invite.uses === 1
                  ? "Used once"
                  : `Used ${String(invite.uses)} times`;
    const joined =
        invite.type === "link" && invite.usedBy.length > 0
            ? `Joined: ${invite.usedBy.map((id) => memberNameOf(members, id)).join(", ")}`
            : undefined;
    const progress = ((): readonly (string | undefined)[] => {
        switch (invite.status) {
            case "pending":
                return [
                    invite.lastSentAt !== null && invite.delivery === "sent"
                        ? `Sent ${agoText(invite.lastSentAt)}`
                        : undefined,
                    waiting ? "Resend in a minute" : undefined,
                    uses,
                    joined,
                    expiresText(invite.expiresAt),
                ];
            case "accepted":
                return [
                    invite.acceptedBy !== null
                        ? `Accepted by ${memberNameOf(members, invite.acceptedBy)}`
                        : "Accepted",
                    invite.acceptedAt !== null ? dayText(invite.acceptedAt) : undefined,
                ];
            case "revoked":
                return [
                    invite.revokedAt !== null ? `Revoked ${dayText(invite.revokedAt)}` : undefined,
                    uses,
                    joined,
                ];
            case "expired":
                return [`Expired ${dayText(invite.expiresAt)}`, uses, joined];
            case "exhausted":
                return [uses, joined];
        }
    })();
    return {
        id: invite.id,
        ...(invite.email === null ? {} : { email: invite.email }),
        status: invite.status,
        ...(invite.delivery === null ? {} : { delivery: invite.delivery }),
        detail: [grantText(members, invite.grant), ...progress]
            .filter((part) => part !== undefined)
            .join(" · "),
        resendWaiting: waiting,
        saving: invite.saving,
    };
}

function inviteNoticeView(
    members: HappyAgentMembersSnapshot,
    created: HappyAgentInviteNotice,
): HappyAgentInviteNoticeView {
    if (created.type === "refused") return { type: "refused", message: created.error.message };
    const detail = `${grantText(members, created.grant)} · ${expiresText(created.expiresAt)}`;
    return created.type === "link"
        ? { type: "link", link: created.link, detail }
        : {
              type: "email",
              id: created.id,
              email: created.email,
              delivery: created.delivery,
              detail,
              saving: created.saving,
          };
}
