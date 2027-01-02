import { AppHappyAgentStatusSettings } from "./AppHappyAgentStatusSettings";
import { AppLocationSettings } from "./AppLocationSettings";
import { formatDate, formatList, formatTime, t } from "happy-desktop-i18n";
import { useCallback, useSyncExternalStore } from "react";
import type {
    AppearanceSnapshot,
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
    HappyAgentSidebarSettingsSnapshot,
    HappyAgentSecurityPolicySnapshot,
    HappyAgentSecret,
    HappyAgentModelKey,
    HappyAgentCustomProviderEditor,
    HappyAgentCustomProviderPrefill,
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
    HappyAgentSidebarVisibilityStore,
    HappyAgentWindowStore,
    HappyAgentPluginsSnapshot,
    KeepAwakeStore,
    StatusBarStore,
    HappyAgentMenusSnapshot,
    HappyAgentThinkingLevel,
    TitleShimmerStore,
    UsageAnalyticsStore,
} from "happy-desktop-state";
import {
    formatHappySettingsUrl,
    parseHappyUrl,
    type HappySettingsPage,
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
    happyAgentCloudProvidersStoreNoop,
    happyAgentCloudUsageStoreNoop,
    type HappyAgentCloudUsageAccount,
    type HappyAgentCloudUsageReading,
    type HappyAgentCloudUsageSnapshot,
    type HappyAgentCloudUsageStore,
    happyAgentPoliciesStoreNoop,
    type ExperimentalFeature,
    happyAgentRepositoriesStoreNoop,
    happyAgentPluginsStoreNone,
    happyAgentSkillsStoreNone,
    happyAgentComputeStoreNoop,
    happyAgentTunnelsStoreNoop,
    type HappyAgentTunnelsStore,
    happyAgentSandboxesStoreNoop,
    happyCloudDevicesStoreNoop,
    type HappyAgentComputeSnapshot,
    happyAgentOnboardingSettingsStoreNoop,
    happyAgentPaymentsStoreNoop,
    happyAgentDailyUsageStoreNoop,
    happyAgentMemberActivityStoreNoop,
    HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR,
    type HappyAgentMemberActivitySnapshot,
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
    type HappyAgentInferenceDiscoverySnapshot,
    type HappyAgentThisComputerSnapshot,
    happyAgentSecretsStoreNoop,
    happyAgentClusterSecretsStoreNoop,
    happyAgentVoiceSettingsStoreNoop,
    happyAgentWindowStoreNoop,
    happyAgentAttentionConnection,
    happyAgentAttentionStoreNoop,
    HAPPY_AGENT_CLIENT_TOOLS,
    type HappyAgentClientToolsAllowedStore,
    happyAgentSurfaceSupportStoreNone,
    keepAwakeStoreCreate,
    statusBarStoreNoop,
    desktopNotificationsStoreNoop,
    titleShimmerStoreNoop,
} from "happy-desktop-state";
import {
    Button,
    happyAgentComposerModelControlProps,
    HappyAgentServerDefaultModelSettings,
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
    HappyAgentThisComputerSettings,
    HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS,
    HappyAgentAiProviders,
    type HappyAgentAiProviderCredentialRow,
    type HappyAgentAiProviderGroup,
    type HappyAgentCloudSection,
    type HappyAgentAiProviderDialogsProps,
    type HappyAgentCloudAccount,
    type HappyAgentCloudAccountAuth,
    type HappyAgentCloudWindowId,
    type MenuItem,
    type HappyAgentProviderAddFormProps,
    type IconTileProps,
    HappyAgentBrowserSettings,
    HappyAgentClientToolSettings,
    HappyAgentDangerSettings,
    HappyAgentMembersSettings,
    type HappyAgentTeamChoiceRow,
    type HappyAgentInviteNoticeView,
    type HappyAgentInviteRow,
    Banner,
    HappyAgentProfilerSettings,
    HappyAgentProfileSettings,
    HappyAgentSecretSettings,
    HAPPY_AGENT_SETTING_IDS,
    HappyAgentSettingsList,
    HappyAgentSettingsShell,
    type HappyAgentLinkedSetting,
    type HappyAgentSettingId,
    HappyAgentTaskSettings,
    HappyAgentSurfaceSettings,
    GptLiveSettings,
    HappyAgentStateSettings,
    HappyAgentUsageSettings,
    HappyAgentTeamActivitySettings,
    type HappyAgentTeamActivitySettingsProps,
    happyAgentCloudColumns,
    happyAgentCloudKeyStatus,
    providerAccountName,
    type HappyAgentProviderRow,
    type HappyAgentProviderSignInDialogProps,
    type HappyAgentProviderSignInRow,
    type HappyAgentSecretRow,
    type HappyAgentSettingsCategory,
    type HappyAgentStateDocument,
    HappyCloudWebSettings,
    ShareButton,
} from "happy-desktop-ui";
import { HappyAgentVersionProvider } from "../HappyAgentVersionProvider";
import { HappyAgentShareSurface } from "./HappyAgentShareSurface";
import {
    happyAgentEntityTile,
    happyAgentDraftAppended,
    happyMessagingStoreNoop,
    type HappyAgentSessionId,
    type HappyAgentSharesStore,
    type HappyMessagingChannelId,
    type HappyAgentShareGives,
    type HappyMessagingChatDestination,
} from "happy-desktop-state";
import { composerTypingFocusAtEnd } from "happy-desktop-ui";
import { AppOnboardingSettings } from "./AppOnboardingSettings";
import { AppSkillsSettings, appSkillsHeading } from "./AppSkillsSettings";
import { AppPaymentsSettings, useBillingSnapshot } from "./AppPaymentsSettings";
import { AppComputeSettings } from "./AppComputeSettings";
import { appTunnelEndpoints, AppTunnelsSettings } from "./AppTunnelsSettings";
import { AppDevicesSettings } from "./AppDevicesSettings";
import { AppTeamsSettings, appTeamsHeading } from "./AppTeamsSettings";
import { AppPoliciesSettings } from "./AppPoliciesSettings";
import { AppRepositoriesSettings } from "./AppRepositoriesSettings";
import { AppClusterSecretSettings } from "./AppClusterSecretSettings";
import { AppSystemMonitorSettings } from "./AppSystemMonitorSettings";
import { HappyAgentPluginsSurface } from "./HappyAgentPluginsSurface";
import { openExternalLink } from "../externalLink";
import { APP_VENDOR_TILES } from "../components/appVendorTile";
import {
    appAnthropicEndpointAdd,
    appCloudProviderDialogProps,
    appPluginProviderDialogProps,
    appCloudProviderPlanBrowser,
    appCloudProviderSignInCodeInstead,
    appCloudProviderRows,
} from "../components/appCloudProviderConnect";
import {
    appInferenceDiscoveryChosen,
    appInferenceDiscoveryProps,
    appThisComputerSettingsState,
} from "../components/appThisComputer";
import { happyAgentSettingsCategoryAvailable } from "../happyAgentSettingsCategoryAvailable";
import {
    AppMobileDirectSection,
    appMobileDirectOff,
    appMobilePairingOptions,
} from "../components/AppMobilePairing";
import {
    automataNone,
    hostHappyAgent,
    shareAgentsOf,
    type AppHappyAgentDirectorySnapshot,
    type AppHappyAgentDirectoryStore,
    type AppHappyAgentAppVersions,
    type AppHappyAgentEntry,
} from "../AppHappyAgentView";

const noThisComputerSubscribe = () => () => undefined;
const noThisComputer = (): HappyAgentThisComputerSnapshot | undefined => undefined;
const noDiscovery = (): HappyAgentInferenceDiscoverySnapshot | undefined => undefined;

/** The heading of a block of categories, by its key in the catalog. */
type HappyAgentSettingsCategoryGroup = "server" | "agents" | "admin" | "advanced";

/**
 * The categories the local settings window offers, in the order they are
 * listed. Their names and headings are read from the catalog when the list is
 * drawn (`happyAgentSettingsCategoryOf`), in the window's language.
 */
export const HAPPY_AGENT_SETTINGS_CATEGORIES: readonly (Omit<
    HappyAgentSettingsCategory,
    "id" | "label" | "group"
> & { readonly id: HappySettingsPage; readonly group?: HappyAgentSettingsCategoryGroup })[] = [
    // Listed in blocks of like things, the everyday ones first and unheaded.
    { icon: "settings", id: "general", tone: "gray" },
    // Local author identity and the optional WorkOS account share one category.
    { icon: "users", id: "account", tone: "blue" },
    // Which of other people's tasks, docs, lists and calendars come to you. Its
    // address stays `sharing`, so links to it keep working.
    { icon: "bell", id: "sharing", tone: "red" },
    { icon: "mobile", id: "mobile-access", tone: "green" },
    // Every device signed in to the person's Happy account; Happy Cloud only.
    { icon: "laptop", id: "devices", tone: "indigo" },
    { icon: "call", id: "voice", tone: "orange" },
    // The person's own browser profile, where web links opened from Happy
    // load; offered only by a host that keeps one.
    { icon: "globe", id: "browser", tone: "teal" },
    // Who is on a Happy Cloud server and the teams they are in, above what
    // its agents do; offered only there.
    { group: "server", icon: "users", id: "members", tone: "orange" },
    { group: "server", icon: "users", id: "teams", tone: "green" },
    // Who may do what with the server's computers, repositories, vaults,
    // plugins and secrets; offered where the server keeps policies.
    { group: "server", icon: "shield", id: "policies", tone: "purple" },
    // The machine the Happy Agent runs on, live; offered where it serves a monitor.
    { group: "server", icon: "pulse", id: "system-monitor", tone: "teal" },
    // What agents on this machine are told, run on, and may use.
    { group: "agents", icon: "doc", id: "instructions", tone: "purple" },
    { group: "agents", icon: "globe", id: "providers", tone: "indigo" },
    // The computers agents run on, beside the models they run; Happy Cloud only.
    { group: "agents", icon: "terminal", id: "compute", tone: "blue" },
    // The networks agents reach through happy-tunnel, beside the computers
    // they run on; Happy Cloud only.
    { group: "agents", icon: "link", id: "tunnels", tone: "red" },
    // The code agents work on, beside the computers they work on; Happy Cloud only.
    { group: "agents", icon: "repository", id: "repositories", tone: "gray" },
    // Usage follows Inference's accounts read the other way round: which of
    // them exist, then what each has spent.
    { group: "agents", icon: "zap", id: "usage", tone: "teal" },
    { group: "agents", icon: "lock", id: "secrets", tone: "green" },
    // The tools a machine offers agents and the server installed; listed only
    // where the machine serves plugins.
    { group: "agents", icon: "plugin", id: "plugins", tone: "orange" },
    // What agents know how to do, beside the plugins that bring some of it;
    // listed once the server says it serves skills.
    { group: "agents", icon: "spark", id: "skills", tone: "teal" },
    // A Happy Cloud server's own setup. Administration and Danger are listed
    // only to its owners; Administration is what each person is asked for when
    // they first join and how long a task everyone left waits before it is
    // archived, listed only where the server reports either. Billing, the
    // server's credit and subscriptions, keeps its own gate: listed only where
    // the server offers either and the reader holds `payments.manage`, owner
    // or not. Its ID stays `payments`, which
    // happy-cluster links as `happy://settings/payments`.
    { group: "admin", icon: "shield", id: "administration", tone: "blue" },
    { group: "admin", icon: "zap", id: "payments", tone: "green" },
    { group: "admin", icon: "alert", id: "danger", tone: "red" },
    // How each project's changes are split into tiers in the Changes listing.
    { group: "advanced", icon: "file-diff", id: "file-tiers", tone: "orange" },
    { group: "advanced", icon: "spark", id: "experimental", tone: "purple" },
    { group: "advanced", icon: "code", id: "debug", tone: "gray" },
];

/** A category's name and what it holds, in the window's language. */
function settingsCategoryWords(
    id: string,
): { readonly label: string; readonly description?: string } | undefined {
    const words = t().app.settings.categories;
    const byId: Readonly<
        Record<string, { readonly label: string; readonly description?: string }>
    > = {
        general: words.general,
        account: words.account,
        sharing: words.sharing,
        "mobile-access": words.mobileAccess,
        devices: words.devices,
        voice: words.voice,
        browser: words.browser,
        members: words.members,
        teams: words.teams,
        policies: words.policies,
        "system-monitor": words.systemMonitor,
        instructions: words.instructions,
        providers: words.providers,
        compute: words.compute,
        tunnels: words.tunnels,
        repositories: words.repositories,
        usage: words.usage,
        secrets: words.secrets,
        plugins: words.plugins,
        skills: words.skills,
        administration: words.administration,
        payments: words.payments,
        danger: words.danger,
        "file-tiers": words.fileTiers,
        experimental: words.experimental,
        debug: words.debug,
    };
    return byId[id];
}

/** A category as the window lists it, named in the window's language. */
function happyAgentSettingsCategoryOf(
    entry: (typeof HAPPY_AGENT_SETTINGS_CATEGORIES)[number],
): HappyAgentSettingsCategory {
    return {
        id: entry.id,
        icon: entry.icon,
        tone: entry.tone,
        label: settingsCategoryWords(entry.id)?.label ?? entry.id,
        ...(entry.group === undefined ? {} : { group: t().app.settings.groups[entry.group] }),
    };
}

export const HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY = "general";

/** Each unfinished feature's switch as an individual setting; Voice calls is on the Voice page. */
const EXPERIMENT_SETTINGS: Readonly<
    Record<Exclude<ExperimentalFeature, "voice">, HappyAgentSettingId>
> = {
    inbox: "inbox",
    genuiFormsPreview: "genui-forms-preview",
};

/**
 * How many settings of its own each category draws in the list of all of them.
 * Instructions is an editor, so it opens instead, as a page of none does.
 */
function settingsListed(id: string): number {
    if (id === "instructions") return 0;
    return HAPPY_AGENT_SETTING_IDS[id as keyof typeof HAPPY_AGENT_SETTING_IDS]?.length ?? 0;
}

/** Categories that hold more than the settings the list draws of them. */
const LISTED_IN_PART: ReadonlySet<string> = new Set(["devices", "providers", "payments", "debug"]);

/** The Admin group's categories, listed and opened only for a server's owners. */
const ADMIN_CATEGORIES: ReadonlySet<string> = new Set(["administration", "danger"]);

/** Categories that were folded into another, by their old address. */
export const HAPPY_AGENT_SETTINGS_MOVED_CATEGORIES: Readonly<Record<string, string>> = {
    surfaces: "sharing",
    tasks: "sharing",
    // Team servers are added and removed by asking the Chief of Staff now.
    servers: "general",
    onboarding: "administration",
    // Links already written name these pages as they once were.
    policy: "policies",
    roles: "teams",
    computes: "compute",
    mcp: "plugins",
};

/**
 * When a platform or device choice decides the theme instead of the default,
 * the Theme row says so, naming what the default would show.
 */
function appearanceSourceProps(appearance: AppearanceSnapshot): { appearanceSource?: string } {
    const decision = appearance.themeDecision;
    if (decision === undefined) return {};
    const level = decision.level;
    if (level.kind !== "device" && level.kind !== "platform") return {};
    const words = t().app.palette;
    const builtIn: Readonly<Record<string, string>> = {
        system: words.themeSystem,
        light: words.themeLight,
        dark: words.themeDark,
        midnight: words.themeMidnight,
    };
    const shown =
        appearance.themes.find((theme) => theme.mode === appearance.mode)?.label ??
        builtIn[appearance.mode] ??
        words.themeSystem;
    const where =
        level.kind === "device"
            ? t().app.settings.thisDevice
            : level.platform === "web"
              ? t().app.settings.webApp
              : level.platform === "desktop"
                ? t().app.settings.desktop
                : level.platform;
    return {
        appearanceSource: t().app.settings.appearanceSource({
            where,
            shown,
            defaultLabel: decision.defaultLabel,
        }),
    };
}

/**
 * The category a `happy://settings/<page>` link opens here, or nothing when
 * this window has no such page. Import lives on the Inference page.
 */
export function happyAgentSettingsSectionOf(address: string): string | undefined {
    const page = settingsLinkOf(address)?.page ?? address;
    const section =
        page === "providers/import" || happyAgentProviderAddLinkParse(page) !== undefined
            ? "providers"
            : happyAgentComputerMonitorLinkParse(page) !== undefined
              ? "compute"
              : (HAPPY_AGENT_SETTINGS_MOVED_CATEGORIES[page] ?? page);
    return happyAgentSettingsCategoryExists(section) ? section : undefined;
}

/** The page and setting a listed `happy://settings/<address>` link names. */
function settingsLinkOf(address: string) {
    const link = parseHappyUrl(`happy://settings/${address}`);
    return link?.type === "settings" ? link : undefined;
}

/** The setting a `happy://settings/<address>` link names on its page. */
export function happyAgentSettingsSettingOf(address: string): string | undefined {
    return settingsLinkOf(address)?.setting;
}

/**
 * Opens what a settings page names beyond its category: an AI provider's
 * add dialog. The import page is the category itself on a desktop, whose
 * This computer section finds the sign-ins on it; elsewhere, as on the web,
 * it opens the add dialog's choices instead.
 */
export function happyAgentSettingsPageOpen(
    session:
        | {
              readonly thisComputer?: () => unknown;
              readonly cloudProviders?: () => HappyAgentCloudProvidersStore | undefined;
          }
        | undefined,
    page: string,
): void {
    if (page === "providers/import") {
        if (!session?.thisComputer?.()) session?.cloudProviders?.()?.addOpen();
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

/**
 * What a plugin's page inside Plugins is headed with. A store page names the
 * plugin under its own icon and keeps the version in Information, so the band
 * carries only the way back; a plain page is headed with its name and version.
 */
function pluginHeadingOf(
    plugins: HappyAgentPluginsSnapshot,
    pluginId: string,
): { readonly title: string; readonly description?: string; readonly titleInBody?: true } {
    const plugin = plugins.plugins.find((entry) => entry.id === pluginId);
    const installation = plugins.installations.find((entry) => entry.pluginId === pluginId);
    const title = plugin?.name ?? installation?.name ?? pluginId;
    if (plugin?.store) return { title, titleInBody: true };
    return {
        title,
        ...(plugin ? { description: t().app.palette.version({ version: plugin.version }) } : {}),
    };
}

/** A computer's monitor page, headed by the computer's name as Compute lists it. */
function computerMonitorHeadingOf(
    compute: HappyAgentComputeSnapshot,
    computerId: string,
): { readonly title: string; readonly description: string } {
    const machine = compute.machines.find((entry) => entry.id === computerId);
    return {
        title: machine?.name ?? t().app.devices.computer,
        description:
            machine?.hostname && machine.hostname !== machine.name
                ? t().app.settings.systemMonitorOf({ hostname: machine.hostname })
                : t().app.settings.categories.systemMonitor.label,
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

/**
 * The Happy Cloud session on the open server: the cloud web app's at the edge,
 * or the desktop app's own, which has no page to switch servers on.
 */
export interface AppCloudWebSession {
    readonly serverName: string;
    onServerSwitch?(): void;
    onSignOut(): void;
}

export interface AppHappyAgentSettingsViewProps {
    appearance: AppearanceStore;
    /** Opens a page in the person's own browser, such as a provider's sign-in page. */
    externalLinkOpen?: (url: string) => void;
    /**
     * Forgets every cookie, sign-in and stored page of the person's own
     * browser profile. Absent where the host keeps none, which drops Browser.
     */
    browserDataClear?: () => Promise<void>;
    /** Present in the cloud web app, and on a Happy Cloud server in the desktop app. */
    cloudWebSession?: AppCloudWebSession;
    /** The renderer and native app versions every server shares; absent outside the desktop shell. */
    appVersions?: AppHappyAgentAppVersions;
    /** Managed Happy Agent controls, present only in the native desktop shell. */
    daemon?: AppHappyAgentDaemonStore;
    /** Set when the open server is not the Happy Agent `daemon` runs. */
    daemonElsewhere?: boolean;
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
    /** What agents may always do in this app. Absent where the host offers them no tools. */
    clientToolsAllowed?: HappyAgentClientToolsAllowedStore;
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
    /** The setting a link opened this page on. */
    linkedSetting?: HappyAgentLinkedSetting;
    onClose(): void;
    onCategorySelect(id: string): void;
    /** Opens the list of every setting, with its search. */
    onSearchOpen(): void;
    /** Opens a person's profile on a Happy Cloud server. */
    onUserProfileOpen?(happyAgentId: string, userId: string): void;
    /** Opens one plugin of this window's Happy Agent, where it is set up and connected. */
    onPluginOpen?(pluginId: string, installationId?: string): void;
    /** The plugin open inside Plugins, when the address names one. */
    pluginId?: string;
    /** The installation of it whose setup the address asks for. */
    pluginInstallationId?: string;
    /** The computer whose system monitor is open inside Compute, when the address names one. */
    computerMonitorId?: string;
    /** Opens an agent's conversation, as a sandbox links to the agent it was made for. */
    onAgentOpen?(agentId: string): void;
    /** Opens a channel or direct message, as a share sent from a settings page goes to it. */
    onChannelOpen?(channelId: HappyMessagingChannelId): void;
    /** Opens one Happy Cloud secret inside Settings › Secrets, as a tunnel's route links to it. */
    onClusterSecretOpen?(secretId: string): void;
    /** The Happy Cloud secret open inside Secrets, when the address names one. */
    clusterSecretId?: string;
    platform?: "desktop" | "web";
    /** The open category; absent on the list of every setting. */
    section?: string;
    /** Draws the category's settings alone, for that list. */
    listed?: boolean;
    settings: HappyAgentSettingsStore;
    /** Window-local preference for animated activity titles. */
    titleShimmer?: TitleShimmerStore;
    windowState?: HappyAgentWindowStore;
}

function useVoiceAccountActions(gptLiveStore: GptLiveStore, voiceHostId: string | undefined) {
    // Identity contract: GptLiveSettings reads accounts from a ref callback,
    // which runs again whenever this callback changes. Only a different agent
    // may read again, or every published read would trigger the next one.
    const voiceAccountsRead = useCallback(() => {
        if (voiceHostId) gptLiveStore.availabilityRead(voiceHostId);
    }, [gptLiveStore, voiceHostId]);
    const voiceAccountSelect = useCallback(
        (accountId: string) => {
            if (voiceHostId) gptLiveStore.accountSelect(voiceHostId, accountId);
        },
        [gptLiveStore, voiceHostId],
    );
    return { voiceAccountsRead, voiceAccountSelect };
}

/** A host without a language choice: settings show no language row. */
const localeUnsubscribed = (): (() => void) => () => undefined;
const localeAbsent = (): undefined => undefined;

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
    const localeStore = props.appearance.locale;
    const locale = useSyncExternalStore(
        localeStore?.subscribe ?? localeUnsubscribed,
        localeStore?.get ?? localeAbsent,
        localeStore?.get ?? localeAbsent,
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
    // General's Happy MCP switch and the availability of Administration both
    // follow the open server's configuration.
    const onboardingSettingsStore = host?.session?.onboardingSettings?.();
    const onboardingSettings = useSyncExternalStore(
        (onboardingSettingsStore ?? happyAgentOnboardingSettingsStoreNoop).subscribe,
        (onboardingSettingsStore ?? happyAgentOnboardingSettingsStoreNoop).get,
        (onboardingSettingsStore ?? happyAgentOnboardingSettingsStoreNoop).get,
    );
    // Only the open Billing page needs subscription identities. Keep the
    // listener stable so an ordinary notification never tears down that read.
    const paymentsStore = host?.session?.payments?.();
    const payments = useBillingSnapshot(
        paymentsStore ?? happyAgentPaymentsStoreNoop,
        props.section === "payments",
    );
    // The reader's sidebar preferences kept with their account, where the server keeps them.
    const sidebarSettingsStore = host?.session?.sidebarSettings?.();
    const sidebarSettings = useSyncExternalStore(
        sidebarSettingsStore?.subscribe ?? noSubscribe,
        sidebarSettingsStore?.get ?? sidebarSettingsUnavailable,
        sidebarSettingsStore?.get ?? sidebarSettingsUnavailable,
    );
    const billingAvailable = payments.available || payments.subscriptions !== undefined;
    const paymentsAbsent = !paymentsStore || (!payments.loading && !billingAvailable);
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
    // The config store already checks /v0/permissions.owner. Cloud web has no
    // Members store. Where one is present, respect its live owner check too.
    const happyMcp = !membersStore || owner ? onboardingSettings.happyMcp : undefined;
    // Plugins is listed only where the machine serves them.
    const pluginsStore = host?.session?.plugins?.();
    // Skills is followed while Settings is open, since only its first read
    // says whether the server serves them at all; it is listed once it has.
    const skillsStore = host?.session?.skills?.() ?? happyAgentSkillsStoreNone;
    const skills = useSyncExternalStore(skillsStore.subscribe, skillsStore.get, skillsStore.get);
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
        props.section === undefined ||
        (happyAgentSettingsCategoryAvailable(props.section, happyCloud) &&
            !(ADMIN_CATEGORIES.has(props.section) && adminAbsent) &&
            !(props.section === "administration" && onboardingAbsent) &&
            !(props.section === "payments" && paymentsAbsent) &&
            !(props.section === "plugins" && pluginsStore === undefined) &&
            !(props.section === "skills" && skills.support === "unsupported") &&
            !(props.section === "policies" && host?.session?.policies?.() === undefined) &&
            !(props.section === "teams" && host?.session?.cloudTeams?.() === undefined) &&
            !(props.section === "devices" && host?.session?.cloudDevices?.() === undefined) &&
            !(props.section === "members" && membersStore === undefined) &&
            !(props.section === "repositories" && host?.session?.repositories?.() === undefined) &&
            !(props.section === "compute" && host?.session?.compute?.() === undefined) &&
            !(props.section === "tunnels" && host?.session?.tunnels?.() === undefined) &&
            !(props.section === "system-monitor" && !systemMonitorShown) &&
            !(props.section === "browser" && props.browserDataClear === undefined))
            ? props.section
            : HAPPY_AGENT_SETTINGS_DEFAULT_CATEGORY;
    // The list leaves out the raw state, which reads every store there is.
    const stateOpen = section === "debug" && !props.listed;
    // Subscribing is what starts the read, so the instructions are asked for
    // only while their category (or raw Dev Tools state) is on screen.
    // Happy Cloud lists no Instructions, so nothing reads them there.
    const instructionsOpen = !happyCloud && (section === "instructions" || stateOpen);
    const instructionsStore = instructionsOpen ? host?.session?.instructions : undefined;
    const instructions = useSyncExternalStore(
        instructionsStore?.subscribe ?? noSubscribe,
        instructionsStore?.get ?? instructionsUnavailable,
        instructionsStore?.get ?? instructionsUnavailable,
    );
    // Likewise its security policy, the Instructions category's other document.
    const securityPolicyStore = instructionsOpen ? host?.session?.securityPolicy : undefined;
    const securityPolicy = useSyncExternalStore(
        securityPolicyStore?.subscribe ?? noSubscribe,
        securityPolicyStore?.get ?? securityPolicyUnavailable,
        securityPolicyStore?.get ?? securityPolicyUnavailable,
    );
    const repositoriesStore = host?.session?.repositories?.();
    const computeStore = host?.session?.compute?.();
    const tunnelsStore = host?.session?.tunnels?.();
    const sandboxesStore = host?.session?.sandboxes?.();
    const devicesStore = host?.session?.cloudDevices?.();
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
            (category.id !== "devices" || devicesStore !== undefined) &&
            (category.id !== "plugins" || pluginsStore !== undefined) &&
            (category.id !== "skills" || skills.support === "supported") &&
            (category.id !== "teams" || teamsStore !== undefined) &&
            (category.id !== "system-monitor" || systemMonitorShown) &&
            (category.id !== "browser" || props.browserDataClear !== undefined) &&
            (!ADMIN_CATEGORIES.has(category.id) || owner) &&
            (category.id !== "administration" ||
                (onboardingSettingsStore !== undefined && onboardingSettings.available)) &&
            (category.id !== "payments" || (paymentsStore !== undefined && billingAvailable)),
    ).map(happyAgentSettingsCategoryOf);
    const hostAvailability = host?.session
        ? happyAgentAvailabilityProject(host.session.connection.get(), true, {
              status: host.status,
              ...(host.message === undefined ? {} : { message: host.message }),
              ...(host.happyCloud ? { happyCloud: true } : {}),
          })
        : undefined;
    const unavailable =
        hostAvailability?.online === false
            ? (hostAvailability.refusal ?? hostAvailability.message)
            : host?.session
              ? undefined
              : t().app.settings.localUnavailable;
    const happyAgentOnline = (): boolean => {
        const current = hostHappyAgent(props.happyAgents.get());
        return current?.session
            ? happyAgentAvailabilityProject(current.session.connection.get(), true, {
                  status: current.status,
                  ...(current.message === undefined ? {} : { message: current.message }),
                  ...(current.happyCloud ? { happyCloud: true } : {}),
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
    const ownStatusStore = section === "account" ? host?.session?.ownStatus?.() : undefined;
    const locationSharingStore =
        section === "account" ? host?.session?.locationSharing?.() : undefined;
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
    // This computer exists only on a Happy Cloud server reached from a
    // desktop that runs one; its search is read only while it is on screen.
    const thisComputerStore = section === "providers" ? host?.session?.thisComputer?.() : undefined;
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
    // Sandboxes are listed in Compute, under the installed computers: read,
    // and followed through `sandbox.updated`, only while Compute is on screen.
    const sandboxesShown = section === "compute" ? sandboxesStore : undefined;
    const sandboxes = useSyncExternalStore(
        (sandboxesShown ?? happyAgentSandboxesStoreNoop).subscribe,
        (sandboxesShown ?? happyAgentSandboxesStoreNoop).get,
        (sandboxesShown ?? happyAgentSandboxesStoreNoop).get,
    );
    // Devices are read, and read again every half minute, only while Devices
    // is on screen.
    const devicesShown = section === "devices" ? devicesStore : undefined;
    const devices = useSyncExternalStore(
        (devicesShown ?? happyCloudDevicesStoreNoop).subscribe,
        (devicesShown ?? happyCloudDevicesStoreNoop).get,
        (devicesShown ?? happyCloudDevicesStoreNoop).get,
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
    // Keep the editor subscription across visibility changes so a dialog's
    // permissions and draft survive. Only the health timer follows visibility.
    const cloudSubscribe = useCallback(
        (listener: () => void) => {
            const release = (cloudProvidersStore ?? happyAgentCloudProvidersStoreNoop).subscribe(
                listener,
            );
            if (!cloudProvidersStore || section !== "providers") return release;
            const refresh = cloudProvidersStore.credentialHealthRefresh;
            let timer: number | undefined;
            const visibilityChange = () => {
                window.clearInterval(timer);
                if (document.visibilityState !== "visible") return;
                refresh();
                timer = window.setInterval(refresh, 60_000);
            };
            visibilityChange();
            document.addEventListener("visibilitychange", visibilityChange);
            return () => {
                window.clearInterval(timer);
                document.removeEventListener("visibilitychange", visibilityChange);
                release();
            };
        },
        [cloudProvidersStore, section],
    );
    const cloudProviders = useSyncExternalStore(
        cloudSubscribe,
        (cloudProvidersStore ?? happyAgentCloudProvidersStoreNoop).get,
        (cloudProvidersStore ?? happyAgentCloudProvidersStoreNoop).get,
    );
    const addScope = cloudProviders.add?.to;
    const detailScope = providers.providers.find(
        (entry) => entry.id === providers.providerDetail?.providerId,
    )?.custom?.scope;
    const cloudProviderDialogs = cloudProvidersStore
        ? providerDialogsProps(
              cloudProviders,
              cloudProvidersStore,
              props.externalLinkOpen,
              addScope && providers.customScopes[addScope]
                  ? (prefill) => {
                        if (!happyAgentOnline()) return;
                        // The provider's own dialog takes the key form's place.
                        cloudProvidersStore.addClose();
                        cloudProvidersStore.detailClose();
                        providersStore.customProviderCreateOpen(addScope, prefill);
                    }
                  : undefined,
          )
        : undefined;
    // How much of each provider's accounts is used, read while Providers is on screen.
    const cloudUsageStore =
        (section === "providers" ? host?.session?.cloudUsage?.() : undefined) ??
        happyAgentCloudUsageStoreNoop;
    const cloudUsage = useSyncExternalStore(
        cloudUsageOpenSubscribe(cloudUsageStore),
        cloudUsageStore.get,
        cloudUsageStore.get,
    );
    const reset = cloudUsage.reset;
    const resetAccount =
        reset &&
        (cloudUsage.readings
            .get(reset.connectionId)
            ?.usage?.accounts.find((account) => account.id === reset.account.id) ??
            reset.account);
    const thisComputer = useSyncExternalStore(
        thisComputerStore?.subscribe ?? noThisComputerSubscribe,
        thisComputerStore?.get ?? noThisComputer,
        thisComputerStore?.get ?? noThisComputer,
    );
    const discoveryStore = thisComputerStore?.discovery;
    const discovery = useSyncExternalStore(
        discoveryStore?.subscribe ?? noThisComputerSubscribe,
        discoveryStore?.get ?? noDiscovery,
        discoveryStore?.get ?? noDiscovery,
    );
    // The voice controller and prompt are read, and re-read every few seconds,
    // only while the Voice category is on screen, including while calls are off.
    // They are this agent's, which hosts every call started on it.
    const voiceAvailability = host ? gptLive.availability.get(host.id) : undefined;
    const voiceAccountId = host ? gptLive.accountIds.get(host.id) : undefined;
    const { voiceAccountsRead, voiceAccountSelect } = useVoiceAccountActions(
        gptLiveStore,
        host?.id,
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
    // A Happy Cloud server that says `memberActivity` shows each person's
    // activity in Usage instead, and the provider accounts' reads are not started.
    const memberActivityStore = usageOpen ? host?.session?.memberActivity?.() : undefined;
    const memberActivity = useSyncExternalStore(
        (memberActivityStore ?? happyAgentMemberActivityStoreNoop).subscribe,
        (memberActivityStore ?? happyAgentMemberActivityStoreNoop).get,
        (memberActivityStore ?? happyAgentMemberActivityStoreNoop).get,
    );
    const providerUsageOpen = usageOpen && memberActivityStore === undefined;
    // Inference reads the same entries for when each account was last used and
    // how its login refreshes, without the token counts Usage follows.
    const usageStore =
        (providerUsageOpen || stateOpen || section === "providers"
            ? host?.session?.providerUsage
            : undefined) ?? happyAgentProviderUsageStoreNoop;
    const usage = useSyncExternalStore(
        providerUsageOpen ? usageOpenSubscribe(usageStore) : usageStore.subscribe,
        usageStore.get,
        usageStore.get,
    );
    // The year of daily totals behind the activity grid, read only while Usage is on screen.
    const dailyUsageStore =
        (providerUsageOpen ? host?.session?.dailyUsage?.() : undefined) ??
        happyAgentDailyUsageStoreNoop;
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
    const debugLogStore = stateOpen ? host?.session?.debugLog : undefined;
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
    // What the server itself starts a conversation on, over the accounts the
    // whole team has: a private one would serve nobody but its owner.
    const serverDefaultMenus = ((): HappyAgentMenusSnapshot | undefined => {
        if (!happyCloud || !catalog) return undefined;
        const menus = happyAgentMenusDerive(catalog, {
            providerId: catalog.defaultProviderId,
            modelId: catalog.defaultModelId,
            ...(catalog.defaultEffort === undefined ? {} : { effort: catalog.defaultEffort }),
            permissionMode: "auto",
        });
        const personal = new Set(
            cloudProviders.connections
                .filter((connection) => connection.scope === "private")
                .map((connection) => connection.id),
        );
        const modelOptions = menus.modelOptions.filter(
            (option) => !personal.has(option.providerId),
        );
        return modelOptions.length === 0 ? undefined : { ...menus, modelOptions };
    })();
    const sessionClock = host?.session?.clock;
    const mobileSetup = happyIntegrationStore.mobileSetup;
    // Linking a phone opens a dialog over Mobile Access: one code that gets
    // the app and pairs it.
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
    // A skill's page is a page inside Skills, its files beside the one shown.
    const skillHeading = section === "skills" ? appSkillsHeading(skills, skillsStore) : undefined;
    // Every page is shared by its link, `happy://settings/<page>`, but Happy Cloud's
    // Secrets, whose header holds New secret instead.
    const settingsShares = host?.session?.shares?.();
    const settingsPage = HAPPY_AGENT_SETTINGS_CATEGORIES.find(({ id }) => id === section)?.id;
    const settingsTitle =
        categories.find((category) => category.id === section)?.label ?? t().common.word.settings;
    // The shell every category stands in.
    const shell = {
        ...(section === undefined ? {} : { activeCategoryId: section }),
        search: {
            onOpen: props.onSearchOpen,
            list: (query: string) => (
                <HappyAgentSettingsList
                    onPageOpen={props.onCategorySelect}
                    pages={categories.map((category) => {
                        const settings = settingsListed(category.id);
                        return {
                            category,
                            description: settingsCategoryWords(category.id)?.description,
                            settings,
                            opens: settings === 0 || LISTED_IN_PART.has(category.id),
                        };
                    })}
                    query={query}
                    settingsRender={(id) => (
                        <AppHappyAgentSettingsView {...props} listed section={id} />
                    )}
                />
            ),
        },
        ...(settingsShares !== undefined &&
        settingsPage !== undefined &&
        !subpageHeading &&
        !(section === "secrets" && happyCloud)
            ? {
                  trailing: (
                      <ShareButton
                          onClick={() =>
                              settingsShares.shareOpen({
                                  kind: "settings",
                                  title: settingsTitle,
                                  url: formatHappySettingsUrl(settingsPage),
                              })
                          }
                      />
                  ),
              }
            : {}),
        ...(section === "system-monitor" ||
        computerMonitorStore !== undefined ||
        skillHeading !== undefined
            ? { body: "fill" as const }
            : {}),
        ...(skillHeading ? { parent: skillHeading.parent } : {}),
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
        windowCaptionStrip: windowState.captionStrip,
        connectionRail: windowState.connectionRail,
        sidebarWidth: props.sidebarVisibility?.get().width,
        // A page this reader lacks opens General instead, on none of its settings.
        ...(props.linkedSetting && section === props.section
            ? { linkedSetting: props.linkedSetting }
            : {}),
    };
    const body = (
        <>
            {section === "experimental" ? (
                <HappyAgentExperimentalSettings
                    features={[
                        // Voice calls is switched on the Voice page, the one
                        // place that names what it turns on.
                        ...EXPERIMENTAL_FEATURES.filter((feature) => feature.id !== "voice").map(
                            (feature) => ({
                                ...feature,
                                enabled: experiments[feature.id],
                                setting: EXPERIMENT_SETTINGS[feature.id],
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
                                        : t().app.settings.noVoiceSettings)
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
                            // The local desktop shows the code that gets the app and
                            // pairs it, unless it is already linked through the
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
                    {stateOpen ? (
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
                        </>
                    ) : null}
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
            ) : section === "sharing" ? (
                directory.happyAgents.map((entry) => (
                    <HappyAgentConnectionSettingsSection
                        connectionLabel={entry.label}
                        key={entry.id}
                        {...entryUnavailable(entry)}
                    >
                        <AppHappyAgentAutoJoinSettings entry={entry} entity="task" />
                        {/* Nobody joins a Happy Cloud server's vaults. */}
                        {entry.happyCloud ? null : (
                            <AppHappyAgentAutoJoinSettings entry={entry} entity="surface" />
                        )}
                    </HappyAgentConnectionSettingsSection>
                ))
            ) : section === "account" ? (
                // The local author identity and optional WorkOS connection.
                <>
                    {props.cloudWebSession ? (
                        <HappyCloudWebSettings
                            {...(props.cloudWebSession.onServerSwitch
                                ? { onServerSwitch: props.cloudWebSession.onServerSwitch }
                                : {})}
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
                            : { photoUnavailable: t().app.settings.photoUnavailable })}
                        {...(profile.error ? { error: profile.error.message } : {})}
                        {...(profile.saveError ? { saveError: profile.saveError } : {})}
                        {...(unavailable === undefined ? {} : { unavailable })}
                    />
                    {ownStatusStore ? (
                        <AppHappyAgentStatusSettings
                            store={ownStatusStore}
                            {...(unavailable === undefined ? {} : { unavailable })}
                        />
                    ) : null}
                    {locationSharingStore ? (
                        <AppLocationSettings
                            device={host?.session?.deviceLocation?.()}
                            sharing={locationSharingStore}
                            {...(unavailable === undefined ? {} : { unavailable })}
                        />
                    ) : null}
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
            ) : section === "browser" && props.browserDataClear ? (
                <HappyAgentBrowserSettings onDataClear={props.browserDataClear} />
            ) : section === "file-tiers" ? (
                fileTierSettings(changeTiers, changeTiersStore, unavailable)
            ) : section === "instructions" ? (
                <HappyAgentInstructionsSettings
                    documents={[
                        {
                            bytes: instructions.bytes,
                            description: t().app.settings.instructionsDescription,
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
                            placeholder: t().app.settings.instructionsPlaceholder,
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
                            description: t().app.settings.securityDescription,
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
                            placeholder: t().app.settings.securityPlaceholder,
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
                    {serverDefaultMenus && modelStore ? (
                        <HappyAgentServerDefaultModelSettings
                            model={happyAgentComposerModelControlProps(serverDefaultMenus, {
                                onModelChange: () => undefined,
                                onEffortChange: () => undefined,
                            })}
                            onSave={(next) =>
                                modelStore.serverDefaultUpdate({
                                    providerId: next.account,
                                    modelId: next.model,
                                    ...(next.effort === undefined
                                        ? {}
                                        : { effort: next.effort as HappyAgentThinkingLevel }),
                                })
                            }
                            readOnly={!cloudProviders.teamAllowed}
                            unavailable={!happyAgentOnline()}
                        />
                    ) : null}
                    {cloudProvidersStore ? (
                        <HappyAgentAiProviders
                            groups={cloudGroups(
                                cloudProviders,
                                cloudProvidersStore,
                                cloudUsage,
                                cloudUsageStore,
                                currentTime,
                                memberNames(members),
                                providers.providers,
                                providersStore.providerDetailOpen,
                            )}
                            reset={
                                reset &&
                                resetAccount && {
                                    account: resetAccount,
                                    provider: cloudVendorName(resetAccount.vendor),
                                    status: reset.status,
                                    onConfirm: cloudUsageStore.resetConfirm,
                                    onClose: cloudUsageStore.resetClose,
                                }
                            }
                            plugin={appPluginProviderDialogProps(
                                cloudProviders,
                                cloudProvidersStore,
                            )}
                            loading={cloudProviders.loading}
                            {...((cloudProviders.error ?? providers.error)
                                ? { error: (cloudProviders.error ?? providers.error)!.message }
                                : {})}
                            {...(cloudProviders.saveError
                                ? { saveError: cloudProviders.saveError.message }
                                : {})}
                            {...((dialog) => (dialog ? { provider: dialog } : {}))(
                                appCloudProviderDialogProps(
                                    cloudProviders,
                                    cloudProvidersStore,
                                    t().app.cloudOnboarding.thisServer,
                                    props.externalLinkOpen,
                                ),
                            )}
                            {...(cloudProviderDialogs ? { dialogs: cloudProviderDialogs } : {})}
                            {...(cloudProviders.privateAllowed || cloudProviders.teamAllowed
                                ? {
                                      // "Add account" lists what onboarding connects AI
                                      // with; each group's own "Add account" keeps it there,
                                      // the team's where the reader may.
                                      connect: {
                                          rows: (to?: "team" | "private") =>
                                              appCloudProviderRows(
                                                  cloudProviders,
                                                  cloudProvidersStore,
                                                  providers,
                                                  (scope) => {
                                                      if (!happyAgentOnline()) return;
                                                      // One that may be a person's own machine is
                                                      // theirs, unless added in the team's group.
                                                      const own =
                                                          to === undefined &&
                                                          providers.tunnelProviders &&
                                                          providers.customScopes.private;
                                                      providersStore.customProviderCreateOpen(
                                                          own ? "private" : scope,
                                                      );
                                                  },
                                                  to,
                                              ),
                                      },
                                  }
                                : {})}
                        />
                    ) : null}
                    {thisComputerStore && thisComputer && discoveryStore && discovery ? (
                        <HappyAgentThisComputerSettings
                            {...((found) => (found ? { discovery: found } : {}))(
                                // Nothing to draw before the reader asked for a look.
                                discovery.status === "none" && discovery.sending === null
                                    ? undefined
                                    : appInferenceDiscoveryProps(
                                          thisComputer,
                                          discovery,
                                          discoveryStore,
                                      ),
                            )}
                            {...((chosen) =>
                                chosen > 0 || discovery.sending === "import"
                                    ? {
                                          importAction: {
                                              label: t().app.settings.importCount({
                                                  count: chosen,
                                              }),
                                              disabled: discovery.status !== "done" || chosen === 0,
                                              busy: discovery.sending === "import",
                                              onImport: discoveryStore.importStart,
                                          },
                                      }
                                    : {})(appInferenceDiscoveryChosen(discovery))}
                            {...((error) => (error ? { error } : {}))(thisComputer.error)}
                            onConnect={thisComputerStore.thisComputerConnect}
                            onSearch={discoveryStore.searchStart}
                            pending={thisComputer.pending}
                            searching={discovery.sending === "search"}
                            {...(thisComputer.user ? { runsAs: thisComputer.user } : {})}
                            state={appThisComputerSettingsState(thisComputer)}
                        />
                    ) : null}
                    {/* Cloud accounts open this same details sheet from their own group. */}
                    {happyCloud && !detailScope ? null : (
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
                            sheetOnly={happyCloud}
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
                            {...(!happyCloud ||
                            (detailScope === "team" && providers.customScopes.team)
                                ? {
                                      onKeyAdd: (providerId, input) =>
                                          providersStore.credentialAdd(providerId, input),
                                      onKeyEnabledChange: (providerId, keyId, enabled) => {
                                          if (happyAgentOnline())
                                              providersStore.credentialEnabledUpdate(
                                                  providerId,
                                                  keyId,
                                                  enabled,
                                              );
                                      },
                                      onKeyRemove: (providerId, keyId) => {
                                          if (happyAgentOnline())
                                              providersStore.credentialRemove(providerId, keyId);
                                      },
                                  }
                                : {})}
                            {...(detailScope && providers.customScopes[detailScope]
                                ? {
                                      onCustomProviderEdit: (providerId: string) => {
                                          if (!happyAgentOnline()) return;
                                          // The editor takes the details' place rather than stacking on them.
                                          providersStore.providerDetailClose();
                                          providersStore.customProviderEditOpen(providerId, {
                                              movable: true,
                                          });
                                      },
                                  }
                                : {})}
                            providers={providerRows(
                                happyCloud
                                    ? providers.providers.filter(
                                          (entry) =>
                                              entry.custom &&
                                              entry.id === providers.providerDetail?.providerId,
                                      )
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
                                      signInLocked: t().app.settings.signInLocked,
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
                    <AppCustomProviderDialog
                        endpointImages={cloudProviders.endpointImages}
                        onAnthropicAdd={appAnthropicEndpointAdd(
                            cloudProviders,
                            cloudProvidersStore,
                            providers.customProviderEditor?.scope,
                            () => providersStore.customProviderEditorClose(),
                        )}
                        snapshot={providers}
                        store={providersStore}
                        tunnels={tunnelsStore}
                    />
                </>
            ) : section === "plugins" ? (
                pluginsShown ? (
                    <HappyAgentPluginsSurface
                        // Another address is another page, opened on its own setup.
                        key={`${pluginOpen ?? ""}/${props.pluginInstallationId ?? ""}`}
                        embedded
                        people={members.members.flatMap((member) =>
                            member.userId === null || member.name === null
                                ? []
                                : [
                                      {
                                          userId: member.userId,
                                          name: member.name,
                                          self: member.self,
                                          ...(member.photo ? { imageUrl: member.photo.url } : {}),
                                      },
                                  ],
                        )}
                        policies={policies}
                        {...(policiesShown ? { policiesStore: policiesShown } : {})}
                        onExternalLinkOpen={props.externalLinkOpen ?? openExternalLink}
                        onPluginOpen={(pluginId) => props.onPluginOpen?.(pluginId)}
                        {...(categories.some((category) => category.id === "tunnels")
                            ? { onTunnelsOpen: () => props.onCategorySelect("tunnels") }
                            : {})}
                        {...(categories.some((category) => category.id === "secrets")
                            ? { onSecretsOpen: () => props.onCategorySelect("secrets") }
                            : {})}
                        {...(pluginOpen === undefined ? {} : { pluginId: pluginOpen })}
                        {...(props.pluginInstallationId === undefined
                            ? {}
                            : { installationId: props.pluginInstallationId })}
                        {...(genUiActionResults ? { genUiActionResults } : {})}
                        store={pluginsShown}
                    />
                ) : null
            ) : section === "skills" ? (
                <AppSkillsSettings snapshot={skills} store={skillsStore} />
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
                        {...(host?.session?.entityAvatars?.()
                            ? { icons: host.session.entityAvatars()! }
                            : {})}
                        {...(host?.session?.pictureCrop?.()
                            ? { pictureCrop: host.session.pictureCrop()! }
                            : {})}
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
                        {...(host?.session?.entityAvatars?.()
                            ? { icons: host.session.entityAvatars()! }
                            : {})}
                        {...(host?.session?.pictureCrop?.()
                            ? { pictureCrop: host.session.pictureCrop()! }
                            : {})}
                    />
                ) : null
            ) : section === "payments" ? (
                paymentsStore ? (
                    <AppPaymentsSettings
                        key={host?.id}
                        offline={hostAvailability?.online === false}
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
                        {...(host?.session?.computerMonitor
                            ? { machineMonitor: host.session.computerMonitor }
                            : {})}
                        {...(sandboxesShown
                            ? {
                                  sandboxes: {
                                      snapshot: sandboxes,
                                      store: sandboxesShown,
                                      ...(props.onAgentOpen
                                          ? { onAgentOpen: props.onAgentOpen }
                                          : {}),
                                      ...(categories.some((category) => category.id === "payments")
                                          ? {
                                                onBillingOpen: () =>
                                                    props.onCategorySelect("payments"),
                                            }
                                          : {}),
                                  },
                              }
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
                        {...(policiesStore
                            ? { onPoliciesOpen: () => props.onCategorySelect("policies") }
                            : {})}
                        policies={policies}
                        snapshot={tunnels}
                        store={tunnelsShown}
                    />
                ) : null
            ) : section === "devices" ? (
                devicesShown ? (
                    <AppDevicesSettings
                        snapshot={devices}
                        onDevicesChanged={devicesShown.devicesChanged}
                        {...(host?.session?.onboarding?.phonePairing
                            ? { phonePairing: host.session.onboarding.phonePairing }
                            : {})}
                        {...(sessionClock ? { clock: sessionClock } : {})}
                        {...(host?.label ? { serverLabel: host.label } : {})}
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
                        {...(host?.session?.pictureCrop?.()
                            ? { pictureCrop: host.session.pictureCrop()! }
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
                            name: member.name ?? t().app.teams.notSignedIn,
                            ...(member.photo ? { imageUrl: member.photo.url } : {}),
                            teams: member.teams,
                            owner: member.owner,
                            ...ownerLockedOf(members, member),
                            joined: t().app.settings.joined({
                                date: formatDate(member.joinedAt, {
                                    month: "short",
                                    day: "numeric",
                                }),
                            }),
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
                        bots={members.bots.map((bot) => {
                            const creator =
                                bot.createdBy === null
                                    ? undefined
                                    : memberNames(members).get(bot.createdBy);
                            return {
                                id: bot.botId,
                                name: bot.name,
                                ...(bot.username === null ? {} : { username: bot.username }),
                                ...(bot.avatar ? { imageUrl: bot.avatar.url } : {}),
                                ...(bot.avatar?.icon
                                    ? { imageTile: happyAgentEntityTile(bot.avatar.icon) }
                                    : {}),
                                ...(creator === undefined ? {} : { createdBy: creator }),
                            };
                        })}
                        {...(host?.happyCloud &&
                        host.session?.userProfile &&
                        props.onUserProfileOpen
                            ? {
                                  // A bot is opened at its user's profile.
                                  onBotOpen: (botId: string) => {
                                      const bot = members.bots.find(
                                          (entry) => entry.botId === botId,
                                      );
                                      if (bot) props.onUserProfileOpen?.(host.id, bot.userId);
                                  },
                              }
                            : {})}
                        externalUsers={members.externalUsers.map((user) => ({
                            id: user.id,
                            name: user.name,
                            ...(user.handle === null ? {} : { handle: user.handle }),
                            system: user.system,
                            ...(user.avatar ? { imageUrl: user.avatar.url } : {}),
                            disabled: user.disabled,
                            saving: user.saving,
                            ...(user.refusal ? { refusal: user.refusal.message } : {}),
                        }))}
                        onExternalUserRemove={(externalUserId) =>
                            membersShown.externalUserRemove(externalUserId)
                        }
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
                    <Banner tone="neutral" title={t().app.settings.noMembers}>
                        {t().app.settings.noMembersDescription}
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
                                  new Error(unavailable ?? t().app.settings.localUnavailable),
                              )
                    }
                    secrets={secretRows(secrets.secrets)}
                    {...(secrets.error ? { error: secrets.error.message } : {})}
                    {...(unavailable === undefined ? {} : { unavailable })}
                />
            ) : section === "usage" && memberActivityStore ? (
                <HappyAgentTeamActivitySettings
                    {...teamActivityProps(memberActivity, members, currentTime)}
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
                <>
                    <HappyAgentGeneralSettings
                        {...(localeStore && locale
                            ? {
                                  language: {
                                      preference: locale.preference,
                                      systemLocale: locale.systemLocale,
                                      onChange: (preference) =>
                                          localeStore.languageSelect(preference),
                                  },
                              }
                            : {})}
                        appearanceModes={props.appearance.supportedModes}
                        appearanceThemes={appearance.themes}
                        {...(happyMcp && onboardingSettingsStore
                            ? {
                                  happyMcp: {
                                      enabled: happyMcp.enabled,
                                      saving: happyMcp.saving,
                                      saveError: happyMcp.saveError?.message,
                                      onChange: (enabled) => {
                                          if (happyAgentOnline())
                                              onboardingSettingsStore.happyMcpEnabledUpdate(
                                                  enabled,
                                              );
                                      },
                                  },
                              }
                            : {})}
                        {...appearanceSourceProps(appearance)}
                        {...(appearance.themeDeviceOnly === undefined
                            ? {}
                            : {
                                  appearanceDeviceOnly: appearance.themeDeviceOnly,
                                  onAppearanceDeviceOnlyChange: (deviceOnly: boolean) =>
                                      props.appearance.themeDeviceOnlyUpdate(deviceOnly),
                              })}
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
                                      ...(props.appVersions?.onUpdatesCheck || props.daemon
                                          ? {
                                                onUpdatesCheck: () => {
                                                    props.appVersions?.onUpdatesCheck?.();
                                                    if (props.daemon) daemonStore.daemonCheck();
                                                },
                                            }
                                          : {}),
                                      serverLabel: happyCloud
                                          ? (host?.label ?? "Happy Cloud")
                                          : props.daemonElsewhere
                                            ? (host?.label ?? "Happy Agent")
                                            : t().app.settings.thisComputer,
                                      // The channel picks the native app's own updates and
                                      // any Happy Agent it manages, whichever server is
                                      // open, so it shows wherever the native app does.
                                      ...(props.appVersions?.native || props.daemon
                                          ? {
                                                previewUpdatesEnabled:
                                                    settings.previewUpdatesEnabled,
                                                onPreviewUpdatesChange:
                                                    props.settings.previewUpdatesUpdate,
                                            }
                                          : {}),
                                      // A Happy Cloud server runs and updates its own
                                      // cluster; the agent on this computer is not it,
                                      // and is listed under its own heading.
                                      ...(happyCloud
                                          ? {
                                                cluster: host?.version
                                                    ? { version: host.version }
                                                    : {},
                                            }
                                          : {}),
                                      ...(props.daemon
                                          ? {
                                                agent: daemonView,
                                                ...(happyCloud || props.daemonElsewhere
                                                    ? { agentElsewhere: true }
                                                    : {}),
                                                onAgentCheck: daemonStore.daemonCheck,
                                                onAgentRestart: daemonStore.daemonRestart,
                                                onAgentUpgrade: daemonStore.daemonUpgrade,
                                                onAgentVersionSelect:
                                                    daemonStore.daemonVersionSelect,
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
                                                  .find(
                                                      (candidate) => candidate.id === next.modelId,
                                                  );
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
                        modelPinned={models.type === "ready" && models.pins.length > 0}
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
                        {...(sidebarSettingsStore && sidebarSettings.status === "ready"
                            ? {
                                  subtasksHidden: sidebarSettings.subtasksHidden,
                                  onSubtasksHiddenChange: sidebarSettingsStore.subtasksHiddenUpdate,
                              }
                            : {})}
                        {...(defaultMenus ? { defaultAccessMenus: defaultMenus } : {})}
                        onPermissionModeChange={(mode) => {
                            if (happyAgentOnline())
                                props.settings.defaultPermissionModeUpdate(mode);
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
                    {props.clientToolsAllowed && host ? (
                        <ClientToolSettings
                            happyAgentId={host.id}
                            offered={happyCloud}
                            store={props.clientToolsAllowed}
                        />
                    ) : null}
                </>
            )}
        </>
    );
    if (props.listed) return body;
    const page = (
        <HappyAgentSettingsShell
            {...shell}
            {...(pluginHeading?.titleInBody && subpageHeading === pluginHeading
                ? { titleInBody: true }
                : {})}
            description={
                subpageHeading
                    ? subpageHeading.description
                    : section === "secrets" && happyCloud
                      ? t().app.settings.secretsCloudDescription
                      : section === "payments" && payments.subscriptions
                        ? payments.available
                            ? t().app.settings.paymentsSubscriptionsDescription
                            : t().app.settings.subscriptionsOnlyDescription
                        : section && settingsCategoryWords(section)?.description
            }
            title={
                skillHeading?.title ??
                subpageHeading?.title ??
                (section === undefined
                    ? t().common.action.search
                    : (categories.find((category) => category.id === section)?.label ??
                      t().common.word.settings))
            }
        >
            {body}
        </HappyAgentSettingsShell>
    );
    return (
        <HappyAgentVersionProvider lastKnownVersion={host?.version}>
            {page}
            {/* Settings stand outside the workspace, so they draw Share's Copied and Send to… themselves. */}
            {settingsShares && host?.session ? (
                <SettingsShareSurface
                    host={host}
                    session={host.session}
                    shares={settingsShares}
                    {...(props.onAgentOpen ? { onAgentOpen: props.onAgentOpen } : {})}
                    {...(props.onChannelOpen ? { onChannelOpen: props.onChannelOpen } : {})}
                />
            ) : null}
        </HappyAgentVersionProvider>
    );
}

/**
 * What agents on this server may do in the app without asking. Shown on a
 * server that can ask at all, and wherever something is allowed.
 */
function ClientToolSettings(props: {
    readonly happyAgentId: string;
    readonly offered: boolean;
    readonly store: HappyAgentClientToolsAllowedStore;
}) {
    const { allowed } = useSyncExternalStore(
        props.store.subscribe,
        props.store.get,
        props.store.get,
    );
    const names = allowed.get(props.happyAgentId) ?? [];
    if (!props.offered && names.length === 0) return null;
    return (
        <HappyAgentClientToolSettings
            onRemove={(id) => {
                const name = names.find((candidate) => candidate === id);
                if (name) props.store.toolRevoke(props.happyAgentId, name);
            }}
            tools={HAPPY_AGENT_CLIENT_TOOLS.flatMap((tool) =>
                names.includes(tool.name) ? [{ id: tool.name, label: tool.label() }] : [],
            )}
        />
    );
}

type SettingsSession = NonNullable<NonNullable<AppHappyAgentEntry["session"]>>;

/**
 * Settings stand outside the workspace, so they draw the Share sheet
 * themselves: a chosen chat is given the link at the end of its draft, or the
 * message being forwarded, and opened, with the caret there.
 */
function SettingsShareSurface(props: {
    readonly host: AppHappyAgentEntry;
    readonly session: SettingsSession;
    readonly shares: HappyAgentSharesStore;
    readonly onAgentOpen?: (agentId: string) => void;
    readonly onChannelOpen?: (channelId: HappyMessagingChannelId) => void;
}) {
    const { session } = props;
    const store = session.messaging?.() ?? happyMessagingStoreNoop;
    const messaging = useSyncExternalStore(store.subscribe, store.get, store.get);
    const automataStore = session.automata?.()?.list();
    const automata = useSyncExternalStore(
        automataStore?.subscribe ?? noThisComputerSubscribe,
        automataStore?.get ?? automataNone,
        automataStore?.get ?? automataNone,
    );
    const send = (chat: HappyMessagingChatDestination, gives: HappyAgentShareGives) => {
        if (gives.kind === "forward") {
            if (chat.kind === "channel") {
                session.messagingChannel?.(chat.channelId)?.messageForwardStart(gives.forwarding);
                props.onChannelOpen?.(chat.channelId);
            } else {
                session.workspace.conversationForwardStart(
                    chat.agentId as HappyAgentSessionId,
                    gives.forwarding,
                );
                props.onAgentOpen?.(chat.agentId);
            }
            return;
        }
        const { text } = gives;
        if (chat.kind === "channel") {
            const channel = session.messagingChannel?.(chat.channelId);
            if (channel) {
                const draft = channel.get().draft;
                channel.draftUpdate(happyAgentDraftAppended(draft, text) ?? draft);
            }
            props.onChannelOpen?.(chat.channelId);
            composerTypingFocusAtEnd(text);
            return;
        }
        props.onAgentOpen?.(chat.agentId);
        void session.workspace.draftAppend(chat.agentId as HappyAgentSessionId, text).then(
            () => composerTypingFocusAtEnd(text),
            () => undefined,
        );
    };
    return (
        <HappyAgentShareSurface
            agents={shareAgentsOf(props.host, automata)}
            messaging={messaging}
            onSend={send}
            shares={props.shares}
        />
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
    if (!entry.session) return { unavailable: t().app.settings.connectionUnavailable };
    const availability = happyAgentAvailabilityProject(entry.session.connection.get(), true, {
        status: entry.status,
        ...(entry.message === undefined ? {} : { message: entry.message }),
        ...(entry.happyCloud ? { happyCloud: true } : {}),
    });
    return availability.online === false
        ? { unavailable: availability.refusal ?? availability.message }
        : {};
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
              ...(entry.happyCloud ? { happyCloud: true } : {}),
          })
        : undefined;
    const unavailable =
        availability?.online === false
            ? (availability.refusal ?? availability.message)
            : store === undefined
              ? t().app.settings.connectionUnavailable
              : snapshot.status === "ready" && !snapshot.online
                ? t().app.settings.reconnectingUserSettings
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

const cloudUsageOpenSubscribes = new WeakMap<
    HappyAgentCloudUsageStore,
    (listener: () => void) => () => void
>();

/**
 * Subscribes Inference to Happy Cloud's account usage and, each time it opens,
 * has the server read every account from its vendor again unless that was
 * done within the hour. Identity contract: one function per store, so React
 * keeps the subscription (and asks no second time) while the page stays open.
 */
function cloudUsageOpenSubscribe(
    store: HappyAgentCloudUsageStore,
): (listener: () => void) => () => void {
    let subscribe = cloudUsageOpenSubscribes.get(store);
    if (subscribe === undefined) {
        subscribe = (listener) => {
            const release = store.subscribe(listener);
            store.usageRefreshStale();
            return release;
        };
        cloudUsageOpenSubscribes.set(store, subscribe);
    }
    return subscribe;
}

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
const SIDEBAR_SETTINGS_UNAVAILABLE: HappyAgentSidebarSettingsSnapshot = { status: "unsupported" };
const sidebarSettingsUnavailable = () => SIDEBAR_SETTINGS_UNAVAILABLE;
const SECURITY_POLICY_UNAVAILABLE: HappyAgentSecurityPolicySnapshot = INSTRUCTIONS_UNAVAILABLE;
const securityPolicyUnavailable = () => SECURITY_POLICY_UNAVAILABLE;

function documentError(
    store: { get(): HappyAgentInstructionsSnapshot } | undefined,
    snapshot: HappyAgentInstructionsSnapshot,
): string | undefined {
    return store === undefined
        ? t().app.settings.windowNotConnected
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
            ...(model.wire === undefined ? {} : { wire: model.wire }),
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
        ...(provider.custom ? { custom: provider.custom } : {}),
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
                                    coolingUntil: formatTime(credential.coolingUntil, {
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

function cloudKindName(kind: HappyAgentCloudCredential["kind"]): string {
    const words = t().app.inference;
    const names: Readonly<Record<HappyAgentCloudCredential["kind"], string>> = {
        api_key: words.apiKey,
        aws_keys: words.awsKeys,
        oauth: words.subscription,
        oauth_token: words.setupToken,
    };
    return names[kind];
}

/** How each kind of credential signs in, as the accounts table names it. */
const CLOUD_KIND_AUTH = {
    api_key: "apiKey",
    aws_keys: "awsKeys",
    oauth: "signIn",
    oauth_token: "setupToken",
} as const satisfies Record<HappyAgentCloudCredential["kind"], HappyAgentCloudAccountAuth>;

function cloudVendorName(vendor: string): string {
    return CLOUD_VENDOR_NAMES[vendor] ?? vendor;
}

/**
 * The quota window every subscription of a vendor keeps, whether or not one
 * is read yet: the week. The others (a session, Claude's Fable week) depend on
 * the plan, so they are columns only where an account reports them: a Claude
 * Team seat has no session at all.
 */
const CLOUD_VENDOR_WINDOWS: Readonly<Record<string, readonly HappyAgentCloudWindowId[]>> = {
    "claude-code": ["weekly"],
    codex: ["weekly"],
};

/**
 * A connection's tile: its one vendor's, from the team connection's own ID
 * or the credentials it holds; a person for the reader's mixed account, and
 * a stack for a named provider of several vendors or none yet.
 */
function cloudConnectionTile(connection: HappyAgentCloudConnection): IconTileProps {
    const own = APP_VENDOR_TILES[connection.id];
    if (own) return own;
    const vendors = new Set(
        (connection.credentials?.map((credential) => credential.vendor) ?? connection.vendors).map(
            (vendor) => APP_VENDOR_TILES[vendor]?.mark ?? vendor,
        ),
    );
    const only = vendors.size === 1 ? [...vendors][0] : undefined;
    const tile = only
        ? Object.values(APP_VENDOR_TILES).find((entry) => (entry.mark ?? "") === only)
        : undefined;
    if (tile) return tile;
    return connection.id === "private"
        ? { ionicon: "person-outline", tone: "blue" }
        : { ionicon: "layers-outline", tone: "indigo" };
}

function accountsText(count: number): string {
    return t().app.inference.accounts({ count });
}

/** A vendor's plan as the account's line names it: `pro` reads "Pro". */
function cloudPlanName(plan: string): string {
    return plan.length === 0 ? plan : `${plan[0]!.toUpperCase()}${plan.slice(1)}`;
}

/** One token's actions, in the menu of its open detail: only those it has here. */
function cloudAccountMenu(
    snapshot: HappyAgentCloudProvidersSnapshot,
    credential: HappyAgentCloudCredential,
): readonly MenuItem[] {
    // An imported sign-in is replaced by signing in directly, a setup token where there is no Claude sign-in.
    const reauth =
        credential.kind === "oauth" &&
        ((credential.vendor === "codex" && snapshot.signIns.has("codex")) ||
            (credential.vendor === "claude-code" &&
                (snapshot.signIns.has("claude") ||
                    (credential.imported !== undefined && snapshot.setupToken))));
    const words = t().app.inference;
    return [
        { kind: "item", id: "rename", label: t().common.action.rename, icon: "edit" },
        ...(happyAgentCloudCredentialReplaceable(credential)
            ? [
                  {
                      kind: "item" as const,
                      id: "replace",
                      label: credential.kind === "api_key" ? words.replaceKey : words.replaceToken,
                      icon: "lock" as const,
                  },
              ]
            : []),
        ...(cloudCredentialConnection(snapshot, credential).connection
            ? [
                  {
                      kind: "item" as const,
                      id: "connection",
                      label: words.connection,
                      icon: "globe" as const,
                  },
              ]
            : []),
        ...(reauth
            ? [
                  {
                      kind: "item" as const,
                      id: "reauth",
                      label: credential.imported ? words.signInDirectly : words.signInAgain,
                      icon: "repeat" as const,
                  },
              ]
            : []),
        { kind: "separator" },
        {
            kind: "item",
            id: "remove",
            label: t().common.action.remove,
            icon: "trash",
            danger: true,
        },
    ];
}

/**
 * One token as a row: its name and state from the providers list, and what
 * it has left from the usage the server read, where it read any. The two
 * agree on IDs: usage accounts are the connection's credentials.
 */
function cloudAccount(
    snapshot: HappyAgentCloudProvidersSnapshot,
    connectionTile: IconTileProps,
    credential: HappyAgentCloudCredential | HappyAgentCloudUsageAccount,
    usage: HappyAgentCloudUsageReading["usage"],
): HappyAgentCloudAccount {
    if (!("kind" in credential)) {
        // A team member sees usage alone. There is no sign-in method or credential state to show.
        const { plan, active, ...account } = credential;
        return { ...account, enabled: active, ...(plan && { plan: cloudPlanName(plan) }) };
    }
    const read = usage?.accounts.find((account) => account.id === credential.id);
    const tile = APP_VENDOR_TILES[credential.vendor];
    const ownTile =
        tile &&
        (tile.mark ?? tile.ionicon ?? tile.icon) !==
            (connectionTile.mark ?? connectionTile.ionicon ?? connectionTile.icon)
            ? tile
            : undefined;
    return {
        id: credential.id,
        label: credential.label,
        ...(read && { email: read.email, resets: read.resets, canReset: read.canReset }),
        ...(ownTile ? { tile: ownTile } : {}),
        ...(read?.plan ? { plan: cloudPlanName(read.plan) } : {}),
        auth: credential.imported ? "imported" : CLOUD_KIND_AUTH[credential.kind],
        ...(credential.imported
            ? {
                  note:
                      credential.imported.warning ??
                      (credential.imported.computerName
                          ? t().app.inference.copiedFrom({
                                computer: credential.imported.computerName,
                            })
                          : t().app.inference.copiedFromComputer),
              }
            : {}),
        state: credential.state,
        enabled: credential.enabled,
        ...(snapshot.credentialsSaving.has(credential.id) ? { saving: true } : {}),
        ...(credential.coolingUntil === null ? {} : { coolingUntil: credential.coolingUntil }),
        reason: credential.reason,
        lastErrorAt: credential.lastErrorAt ?? null,
        lastErrorKind: credential.lastErrorKind ?? null,
        metered: read?.metered ?? false,
        utilization: read?.utilization ?? null,
        windows: read?.windows ?? [],
    };
}

/**
 * Inference's two groups of accounts: the team's (every team connection,
 * each vendor's own first) and the reader's own; then, for a manager on a
 * server that moves accounts, every other member's own. Each holds one table
 * per connection and vendor. Every action on a token opens its connection's
 * detail in the store first, so its dialogs know which connection they act on.
 */
function cloudGroups(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    usage: HappyAgentCloudUsageSnapshot,
    usageStore: HappyAgentCloudUsageStore,
    currentTime: number,
    names: ReadonlyMap<string, string>,
    providers: readonly HappyAgentProviderEntry[],
    open: (providerId: string) => void,
): readonly HappyAgentAiProviderGroup[] {
    const now = (connection: HappyAgentCloudConnection): number =>
        currentTime > 0 ? currentTime : (usage.readings.get(connection.id)?.usage?.sampledAt ?? 0);
    const sampled = snapshot.connections.map(now).find((at) => at > 0) ?? currentTime;
    // A named connection made before groups went away is shown with its scope's, under its own name.
    const ofScope = (scope: "team" | "private") =>
        snapshot.connections
            .filter((connection) => connection.scope === scope)
            .sort(
                (a, b) =>
                    Number(happyAgentCloudConnectionNamed(a)) -
                    Number(happyAgentCloudConnectionNamed(b)),
            );
    const sectionsOf = (connections: readonly HappyAgentCloudConnection[]) =>
        connections.flatMap((connection) =>
            cloudSections(
                snapshot,
                store,
                usage,
                usageStore,
                connection,
                happyAgentCloudConnectionNamed(connection)
                    ? connection.name
                    : connection.scope === "team"
                      ? connection.name
                      : undefined,
            ),
        );
    const endpoints = (scope: "team" | "private"): HappyAgentCloudSection[] =>
        providers
            .filter((provider) => provider.custom?.scope === scope)
            .map((provider) => ({
                id: `endpoint:${provider.id}`,
                name: providerAccountName(provider.id, provider.name),
                tile: { icon: "globe", tone: "blue" },
                accounts: [],
                columns: [],
                pool: null,
                endpoint: {
                    description: [
                        happyAgentServiceName(provider.type),
                        t().settingsGeneral.providers.modelCount({ count: provider.models.length }),
                    ].join(" · "),
                    onOpen: () => open(provider.id),
                },
            }));
    const teamEndpoints = endpoints("team");
    const ownEndpoints = endpoints("private");
    const team = ofScope("team");
    const own = ofScope("private");
    const groups: HappyAgentAiProviderGroup[] = [];
    const plugins = snapshot.pluginProviders.filter((provider) => provider.modelIds.length > 0);
    if (team.length > 0 || snapshot.teamAllowed || plugins.length > 0 || teamEndpoints.length > 0) {
        const sections = [...sectionsOf(team), ...teamEndpoints];
        for (const provider of plugins) {
            sections.push({
                id: provider.id,
                name: provider.name,
                tile: { icon: "spark", tone: "indigo" },
                accounts: [],
                columns: [],
                pool: null,
                plugin: {
                    image: provider.image,
                    models: provider.models
                        .filter((model) => provider.modelIds.includes(model.id))
                        .map((model) => model.name),
                    ...(snapshot.teamAllowed && provider.canManage
                        ? { onManage: () => store.pluginProviderOpen(provider.id) }
                        : {}),
                },
            });
        }
        groups.push({
            id: "team",
            name: t().app.inference.team,
            tile: { ionicon: "layers-outline", tone: "indigo" },
            meta: cloudGroupMeta(t().app.inference.teamMeta, team, teamEndpoints.length),
            now: sampled,
            sections,
            empty: t().app.inference.teamEmpty,
            ...(snapshot.teamAllowed ? { addTo: "team" as const, persistent: true } : {}),
        });
    }
    if (own.length > 0 || snapshot.privateAllowed || ownEndpoints.length > 0) {
        const sections = [...sectionsOf(own), ...ownEndpoints];
        groups.push({
            id: "private",
            name: t().app.inference.personal,
            tile: { ionicon: "person-outline", tone: "blue" },
            meta: cloudGroupMeta(t().app.inference.personalMeta, own, ownEndpoints.length),
            now: own[0] ? now(own[0]) : sampled,
            sections,
            empty: t().app.inference.personalEmpty,
            ...(snapshot.privateAllowed ? { addTo: "private" as const, persistent: true } : {}),
        });
    }
    // Every other member's own, as a manager reads them: read here, changed only by their owner.
    for (const member of snapshot.members) {
        const name = names.get(member.userId) ?? t().app.payments.aMember;
        const sections = member.connections.flatMap((connection) =>
            cloudSections(
                snapshot,
                store,
                usage,
                usageStore,
                connection,
                happyAgentCloudConnectionNamed(connection) ? connection.name : undefined,
                false,
            ),
        );
        groups.push({
            id: `private:${member.userId}`,
            name,
            tile: { ionicon: "person-outline", tone: "gray" },
            meta: cloudGroupMeta(t().app.inference.memberMeta({ name }), member.connections),
            now: member.connections[0] ? now(member.connections[0]) : sampled,
            sections,
            empty: t().app.inference.memberEmpty({ name }),
            persistent: true,
        });
    }
    return groups;
}

/**
 * Where a connection's accounts may be moved from their rows' right-click
 * menu, on a server that moves them: the reader's own into the team's, by
 * their owner; the team's into the reader's own, by a manager who may keep
 * accounts of their own, except what runs only for the team, as Bedrock keys.
 */
function cloudSectionMove(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    connection: HappyAgentCloudConnection,
    editable: boolean,
): Pick<HappyAgentCloudSection, "moveTo" | "accountMovable" | "onAccountMove"> {
    if (!snapshot.credentialMove || !editable) return {};
    const credentialOf = (accountId: string) =>
        connection.credentials?.find((credential) => credential.id === accountId);
    if (connection.scope === "private")
        return {
            moveTo: "team",
            // Into its vendor's own team connection.
            onAccountMove: (accountId) => {
                const credential = credentialOf(accountId);
                if (credential)
                    store.credentialMove(connection.id, credential.id, credential.vendor);
            },
        };
    if (!snapshot.privateAllowed) return {};
    return {
        moveTo: "private",
        accountMovable: (accountId) => credentialOf(accountId)?.vendor !== "bedrock",
        onAccountMove: (accountId) => store.credentialMove(connection.id, accountId, "private"),
    };
}

/** Whose a group is and what it holds: "Team pool · 7 accounts · 1 signed out". */
function cloudGroupMeta(
    whose: string,
    connections: readonly HappyAgentCloudConnection[],
    endpoints = 0,
): string {
    const count = connections.reduce(
        (sum, connection) => sum + connection.credentialCount,
        endpoints,
    );
    const credentials = connections.flatMap((connection) => connection.credentials ?? []);
    const keys = new Map<string, number>();
    let signedOut = 0;
    let paused = 0;
    for (const credential of credentials) {
        if (credential.kind === "api_key" || credential.kind === "aws_keys") {
            const { text } = happyAgentCloudKeyStatus(credential);
            keys.set(text, (keys.get(text) ?? 0) + 1);
        } else if (credential.state === "invalid") signedOut++;
        else if (!credential.enabled || credential.state === "disabled") paused++;
    }
    return [
        whose,
        ...(count === 0 ? [] : [accountsText(count)]),
        ...Array.from(keys, ([label, total]) => `${label} (${total})`),
        ...(signedOut > 0 ? [t().app.inference.signedOutCount({ count: signedOut })] : []),
        ...(paused > 0 ? [t().app.inference.pausedCount({ count: paused })] : []),
    ].join(" · ");
}

function cloudConnectionEditable(
    snapshot: HappyAgentCloudProvidersSnapshot,
    connection: HappyAgentCloudConnection,
): boolean {
    const allowed = connection.scope === "team" ? snapshot.teamAllowed : snapshot.privateAllowed;
    return allowed && connection.credentials !== undefined;
}

/**
 * One connection's accounts, a table per vendor, in their saved order. The
 * connection's average stands over a vendor's table only where it holds that
 * vendor alone; where the server keeps an order, they can be dragged into one,
 * and where it moves accounts, carried into another group.
 */
function cloudSections(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    usage: HappyAgentCloudUsageSnapshot,
    usageStore: HappyAgentCloudUsageStore,
    connection: HappyAgentCloudConnection,
    /**
     * The one table's name, where the connection is a vendor's own; for a
     * named one, what its vendors' tables are prefixed with.
     */
    name?: string,
    /** False for another member's, which only its owner changes and whose usage is theirs alone. */
    changeable = true,
): readonly HappyAgentCloudSection[] {
    const reading = changeable ? usage.readings.get(connection.id) : undefined;
    const tile = cloudConnectionTile(connection);
    const credentials =
        connection.credentials ??
        (connection.scope === "team" ? reading?.usage?.accounts : undefined);
    if (credentials === undefined)
        return connection.credentialCount === 0
            ? []
            : [
                  {
                      id: connection.id,
                      name: name ?? connection.name,
                      tile,
                      pool: null,
                      accounts: [],
                      columns: [],
                      accountsHidden: t().app.inference.accountsHidden,
                  },
              ];
    const vendors = [...new Set(credentials.map((credential) => credential.vendor))];
    const editable = changeable && cloudConnectionEditable(snapshot, connection);
    const open = () => store.detailOpen(connection.id);
    return vendors.map((vendor) => {
        const own = credentials.filter((credential) => credential.vendor === vendor);
        const ids = new Set(own.map((credential) => credential.id));
        const vendorTile = APP_VENDOR_TILES[vendor] ?? tile;
        return {
            id: `${connection.id}:${vendor}`,
            name:
                name === undefined
                    ? cloudVendorName(vendor)
                    : happyAgentCloudConnectionNamed(connection)
                      ? `${name} · ${cloudVendorName(vendor)}`
                      : name,
            tile: vendorTile,
            pool: vendors.length === 1 ? (reading?.usage?.pool ?? null) : null,
            // Its vendor's week where it holds a subscription, and every other window its
            // accounts' readings report. A table of API keys alone, billed per use, has none.
            columns: !changeable
                ? []
                : happyAgentCloudColumns([
                      ...(own.some(
                          (credential) =>
                              "kind" in credential &&
                              (credential.kind === "oauth" || credential.kind === "oauth_token"),
                      )
                          ? (CLOUD_VENDOR_WINDOWS[vendor] ?? [])
                          : []),
                      ...(reading?.usage?.accounts
                          .filter((account) => ids.has(account.id))
                          .flatMap((account) => account.windows.map((window) => window.id)) ?? []),
                  ]),
            accounts: own.map((credential) =>
                cloudAccount(snapshot, vendorTile, credential, reading?.usage),
            ),
            ...cloudSectionMove(snapshot, store, connection, editable),
            ...(editable
                ? {
                      onAccountReset: (accountId: string) =>
                          usageStore.resetOpen(connection.id, accountId),
                      accountMenu: (accountId: string) => {
                          const credential = connection.credentials?.find(
                              (entry) => entry.id === accountId,
                          );
                          return credential ? cloudAccountMenu(snapshot, credential) : [];
                      },
                      onAccountMenuSelect: (credentialId: string, item: string) => {
                          open();
                          if (item === "rename") store.credentialRenameOpen(credentialId);
                          else if (item === "replace") store.credentialReplaceOpen(credentialId);
                          else if (item === "connection")
                              store.credentialConnectionOpen(credentialId);
                          else if (item === "reauth") store.credentialReauthStart(credentialId);
                          else if (item === "remove") store.credentialRemoveOpen(credentialId);
                      },
                      onAccountEnabledChange: (credentialId: string, enabled: boolean) =>
                          store.credentialEnabledUpdate(connection.id, credentialId, enabled),
                  }
                : {}),
            ...(editable && snapshot.credentialOrder
                ? {
                      // This vendor's in their new order, each other vendor's where it stood.
                      onAccountsOrder: (order: readonly string[]) => {
                          const next = [...order];
                          store.credentialOrderUpdate(
                              connection.id,
                              credentials.map((credential) =>
                                  ids.has(credential.id) ? next.shift()! : credential.id,
                              ),
                          );
                      },
                  }
                : {}),
        };
    });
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
            ...(snapshot.endpointImages && vendor === "openai"
                ? { supportsImages: credential.supportsImages === true }
                : {}),
        },
    };
}

/** The dialog open over the providers: one action on a provider or its token, or its add form. */
function providerDialogsProps(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    externalLinkOpen: ((url: string) => void) | undefined,
    customProviderOpen: ((prefill: HappyAgentCustomProviderPrefill) => void) | undefined,
): HappyAgentAiProviderDialogsProps | undefined {
    const detail = snapshot.detail;
    const connection = detail
        ? snapshot.connections.find((candidate) => candidate.id === detail.connectionId)
        : undefined;
    if (!detail || !connection) return undefined;
    const add = snapshot.add?.anchor?.connectionId === connection.id ? snapshot.add : undefined;
    if ((!detail.action || detail.action.kind === "name") && !add) return undefined;
    return {
        name: connection.name,
        credentials: (connection.credentials ?? []).map((credential) => ({
            id: credential.id,
            label: credential.label,
            meta:
                credential.kind === "api_key" || credential.kind === "aws_keys"
                    ? `${cloudVendorName(credential.vendor)} · ${cloudKindName(credential.kind)} · ${happyAgentCloudKeyStatus(credential).text}`
                    : credential.reason === "signin_missing"
                      ? t().app.inference.vendorSignedOut({
                            vendor: cloudVendorName(credential.vendor),
                        })
                      : `${cloudVendorName(credential.vendor)} · ${cloudKindName(credential.kind)}`,
            ...(happyAgentCloudCredentialReplaceable(credential)
                ? { replaceWith: credential.kind === "api_key" ? "key" : "token" }
                : {}),
            ...cloudCredentialConnection(snapshot, credential),
        })),
        // A group is no longer renamed here: only an account's own actions open.
        ...(detail.action && detail.action.kind !== "name" ? { action: detail.action } : {}),
        ...(detail.phase === "busy" ? { busy: true } : {}),
        ...(detail.error ? { error: detail.error } : {}),
        ...(add
            ? {
                  add: {
                      ...(add.anchor?.credentialId === undefined
                          ? {}
                          : { credentialId: add.anchor.credentialId }),
                      form: providerAddFormProps(
                          snapshot,
                          store,
                          externalLinkOpen,
                          customProviderOpen,
                      ),
                      onClose: () => {
                          store.addClose();
                          store.detailClose();
                      },
                  },
              }
            : {}),
        onActionCancel: () => store.detailClose(),
        onCredentialLabelSave: (label) => store.credentialLabelSave(label),
        onCredentialSecretSave: (secret) => store.credentialSecretSave(secret),
        onCredentialConnectionSave: (change) => store.credentialConnectionSave(change),
        onCredentialRemove: (credentialId) => store.credentialRemove(connection.id, credentialId),
    };
}

/** The token form's props from the AI providers store, while an add is open. */
function providerAddFormProps(
    snapshot: HappyAgentCloudProvidersSnapshot,
    store: HappyAgentCloudProvidersStore,
    externalLinkOpen: ((url: string) => void) | undefined,
    customProviderOpen: ((prefill: HappyAgentCustomProviderPrefill) => void) | undefined,
): HappyAgentProviderAddFormProps {
    const add = snapshot.add!;
    const labelPlaceholder = happyAgentCloudProviderAddLabelDefault(add.flow);
    // A key whose endpoint serves other models is offered as a provider of its own.
    const offer =
        customProviderOpen && add.error?.customProvider?.scope === add.to
            ? add.error.customProvider
            : undefined;
    return {
        flows: happyAgentCloudProviderAddFlows(snapshot),
        flow: add.flow,
        label: add.label,
        ...(labelPlaceholder === undefined ? {} : { labelPlaceholder }),
        phase: add.phase,
        ...(add.signIn ? { signIn: add.signIn } : {}),
        ...(add.error
            ? {
                  error: {
                      title: add.error.title,
                      message: add.error.message,
                      ...(offer ? { customProviderOffer: true } : {}),
                  },
              }
            : {}),
        ...(offer && customProviderOpen
            ? { onCustomProviderOffer: () => customProviderOpen(offer) }
            : {}),
        teamRoutingEditable: snapshot.teamAllowed,
        endpoints: snapshot.endpoints,
        endpoint: add.endpoint,
        auth: add.auth,
        endpointImages: snapshot.endpointImages,
        supportsImages: add.supportsImages,
        onFlowSelect: (flow) => store.addFlowSelect(flow),
        onLabelChange: (label) => store.addLabelUpdate(label),
        onEndpointChange: (endpoint) => store.addEndpointUpdate(endpoint),
        onAuthChange: (auth) => store.addAuthUpdate(auth),
        onSupportsImagesChange: (supportsImages) => store.addSupportsImagesUpdate(supportsImages),
        onApiKeySubmit: (secret, options) => store.apiKeySubmit(secret, options),
        onAwsKeysSubmit: (input) => store.awsKeysSubmit(input),
        onSetupTokenSubmit: (token) => store.setupTokenSubmit(token),
        onSignInStart: () => store.signInStart(),
        onSignInCodeSubmit: (code) => store.signInCodeSubmit(code),
        ...(appCloudProviderPlanBrowser(snapshot)
            ? {
                  planBrowser: true,
                  onSignInCodeInstead: () => appCloudProviderSignInCodeInstead(store, false),
                  onSignInAddressSubmit: (address) => store.signInCallbackSubmit(address),
              }
            : {}),
        ...(externalLinkOpen ? { onExternalOpen: externalLinkOpen } : {}),
    };
}

/**
 * The team's own provider being added or edited, over whichever surface
 * opened it: Settings › Inference, or onboarding's AI step.
 */
export function AppCustomProviderDialog(props: {
    readonly snapshot: HappyAgentProvidersSnapshot;
    readonly store: HappyAgentProvidersStore;
    /** Adds an endpoint that speaks Anthropic's API as a custom Anthropic provider. */
    readonly onAnthropicAdd?: HappyAgentCustomProviderDialogProps["onAnthropicAdd"] | undefined;
    /** Whether this server lets an endpoint be said to make images. */
    readonly endpointImages: boolean;
    /**
     * The server's tunnels, which a provider may go through where the server says
     * so. Settings alone gives them: without them no tunnel is offered, and a
     * provider that goes through one can't be changed here.
     */
    readonly tunnels?: HappyAgentTunnelsStore | undefined;
}) {
    const { snapshot: providers, store: providersStore } = props;
    const editor = providers.customProviderEditor;
    // Tells the store the dialog is on screen: it forgets what is typed once this goes.
    useSyncExternalStore(
        providersStore.customProviderEditorSubscribe,
        providersStore.get,
        providersStore.get,
    );
    // Read, and followed through their events, only while the dialog can show them.
    const tunnelsStore =
        editor && (providers.tunnelProviders || editor.definition?.tunnelRoute)
            ? props.tunnels
            : undefined;
    const tunnels = useSyncExternalStore(
        (tunnelsStore ?? happyAgentTunnelsStoreNoop).subscribe,
        (tunnelsStore ?? happyAgentTunnelsStoreNoop).get,
        (tunnelsStore ?? happyAgentTunnelsStoreNoop).get,
    );
    if (!providers.customProviderEditor) return null;
    const team = providers.customProviderEditor.scope === "team";
    return (
        <HappyAgentCustomProviderDialog
            {...customProviderDialogValues(providers.customProviderEditor)}
            {...(props.onAnthropicAdd ? { onAnthropicAdd: props.onAnthropicAdd } : {})}
            endpointImages={team && props.endpointImages}
            {...(tunnelsStore
                ? {
                      tunnelEndpoints: appTunnelEndpoints(
                          tunnels,
                          tunnelsStore,
                          team ? "team" : "me",
                      ),
                  }
                : {})}
            onTunnelModelsLoad={(route) => providersStore.customProviderTunnelModelsLoad(route)}
            onModelsClear={() => providersStore.customProviderModelsClear()}
            onSavedKeysLoad={() => providersStore.customProviderKeysLoad()}
            onTest={() => providersStore.customProviderTest()}
            onTestClose={() => providersStore.customProviderTestClose()}
            onClose={() => providersStore.customProviderEditorClose()}
            onModelsLoad={(baseUrl, apiKey) =>
                providersStore.customProviderModelsLoad(baseUrl, apiKey)
            }
            onSave={(values) =>
                providersStore.customProviderSave(values.providerId, {
                    name: values.name,
                    ...(values.tunnelRoute
                        ? { tunnelRoute: values.tunnelRoute }
                        : {
                              baseUrl: values.baseUrl ?? "",
                              // Said only to move one that went through a tunnel.
                              ...(editor?.definition?.tunnelRoute ? { tunnelRoute: null } : {}),
                              ...(values.supportsImages === undefined
                                  ? {}
                                  : { supportsImages: values.supportsImages }),
                              ...(values.apiKey ? { apiKey: values.apiKey } : {}),
                          }),
                    protocol: values.protocol,
                    promptCacheKey: values.promptCacheKey,
                    models: values.models.map((model) => ({
                        id: model.id,
                        name: model.name,
                        contextWindow: model.contextWindow,
                        inputTypes: model.images ? ["text", "image"] : ["text"],
                        efforts: model.efforts,
                    })),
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
): Omit<HappyAgentCustomProviderDialogProps, "onSave" | "onAnthropicAdd" | "onRemove" | "onClose"> {
    const definition = editor.definition;
    return {
        scope: editor.scope,
        loading: editor.loading,
        saving: editor.saving,
        removing: editor.removing,
        ...(editor.providerId === undefined ? {} : { providerId: editor.providerId }),
        ...(editor.error ? { error: editor.error.message } : {}),
        ...(editor.testFailed ? { testFailed: editor.testFailed } : {}),
        ...(editor.prefill ? { prefill: editor.prefill } : {}),
        ...(editor.modelList ? { endpointModels: editor.modelList } : {}),
        ...(editor.test ? { test: editor.test } : {}),
        ...(definition
            ? {
                  keySaved: definition.keySaved,
                  ...(editor.keys
                      ? {
                            savedKeys:
                                editor.keys.status === "loaded"
                                    ? {
                                          status: "loaded",
                                          names: editor.keys.list.map(({ label }) => label),
                                      }
                                    : { status: editor.keys.status },
                        }
                      : {}),
                  values: {
                      providerId: definition.providerId,
                      name: definition.name,
                      baseUrl: definition.baseUrl,
                      tunnelRoute: definition.tunnelRoute && {
                          secretId: definition.tunnelRoute.secretId,
                          path: definition.tunnelRoute.path,
                          unavailable: definition.tunnelRoute.status === "unavailable",
                      },
                      protocol: definition.protocol,
                      promptCacheKey: definition.promptCacheKey,
                      supportsImages: definition.supportsImages,
                      models: definition.models.map((model) => ({
                          id: model.id,
                          name: model.name,
                          contextWindow: model.contextWindow,
                          images: model.inputTypes.includes("image"),
                          efforts: model.efforts,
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
        updatedAt: formatDate(secret.updatedAt, { dateStyle: "medium", timeStyle: "short" }),
    }));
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
/**
 * Settings › Usage's per-person activity, each person named and pictured as
 * Members lists them, in that order. Someone no longer on the server keeps
 * their activity under a plain name. Until both have been read nothing is
 * shown, so no one appears unnamed for a moment.
 */
function teamActivityProps(
    activity: HappyAgentMemberActivitySnapshot,
    roster: HappyAgentMembersSnapshot,
    now: number,
): HappyAgentTeamActivitySettingsProps {
    const order = new Map(
        roster.members.flatMap((member, index) =>
            member.userId === null ? [] : [[member.userId, { member, index }] as const],
        ),
    );
    const members = roster.loading
        ? []
        : activity.members
              .map((entry) => {
                  const person = order.get(entry.userId)?.member;
                  return {
                      ...entry,
                      name: person?.name ?? t().app.members.formerMember,
                      ...(person?.photo ? { imageUrl: person.photo.url } : {}),
                  };
              })
              .sort(
                  (left, right) =>
                      (order.get(left.userId)?.index ?? Infinity) -
                      (order.get(right.userId)?.index ?? Infinity),
              );
    const vendorIds = new Set(
        members.flatMap((member) =>
            [...member.totals.byVendor.keys()].filter(
                (id) => id !== HAPPY_AGENT_MEMBER_ACTIVITY_UNKNOWN_VENDOR,
            ),
        ),
    );
    const today = new Date(now);
    const pad = (value: number) => String(value).padStart(2, "0");
    return {
        scope: activity.scope,
        members,
        vendors: [...vendorIds].sort().map((id) => ({ id, name: happyAgentServiceName(id) })),
        today: `${String(today.getFullYear())}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`,
        loading: activity.loading || roster.loading,
        ...(activity.error ? { error: activity.error.message } : {}),
    };
}

function grantText(members: HappyAgentMembersSnapshot, grant: HappyAgentInviteGrant): string {
    const names = grant.teams.map((id) => members.teams.find((team) => team.id === id)?.name ?? id);
    return [
        ...(grant.owner ? [t().app.teams.owner] : []),
        ...(names.length > 0 ? [formatList(names)] : grant.owner ? [] : [t().app.teams.member]),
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
                ...(holds ? {} : { locked: t().app.members.teamLocked }),
            };
        });
}

/** Why the reader can't change someone's owner flag, if they can't. */
function ownerLockedOf(
    members: HappyAgentMembersSnapshot,
    member: HappyAgentMember,
): { ownerLocked?: string } {
    if (!members.owner) return { ownerLocked: t().app.members.ownerFlagLocked };
    const owners = members.members.filter((entry) => entry.owner).length;
    return member.owner && owners <= 1 ? { ownerLocked: t().app.members.lastOwner } : {};
}

/** "Expires in 3 days", "Expires in 5 hours" or "Expires soon". */
function expiresText(expiresAt: number): string {
    const hours = Math.floor((expiresAt - Date.now()) / 3_600_000);
    const words = t().app.members;
    if (hours >= 48) return words.expiresInDays({ count: Math.floor(hours / 24) });
    if (hours >= 2) return t().app.time.expiresInHours({ count: hours });
    return words.expiresSoon;
}

/** "Nov 8". */
function dayText(at: number): string {
    return formatDate(at, { month: "short", day: "numeric" });
}

/** "just now", "12 min ago", "5 hours ago", or the day for anything older. */
function agoText(at: number): string {
    const minutes = Math.floor((Date.now() - at) / 60_000);
    const words = t().app.members;
    if (minutes < 1) return t().app.time.justNow;
    if (minutes < 60) return t().app.time.minutesAgo({ count: minutes });
    if (minutes < 120) return words.anHourAgo;
    if (minutes < 24 * 60) return words.hoursAgo({ count: Math.floor(minutes / 60) });
    return words.onDay({ day: dayText(at) });
}

/** A member's name by account, or a neutral word for someone no longer listed. */
function memberNameOf(members: HappyAgentMembersSnapshot, accountId: string): string {
    return members.members.find((member) => member.id === accountId)?.name ?? t().app.who.someone;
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
    const words = t().app.members;
    const uses =
        invite.type === "email"
            ? undefined
            : invite.maxUses !== null
              ? words.usedOf({ count: invite.uses, max: invite.maxUses })
              : invite.uses === 0
                ? undefined
                : words.usedTimes({ count: invite.uses });
    const joined =
        invite.type === "link" && invite.usedBy.length > 0
            ? words.joinedBy({
                  people: formatList(invite.usedBy.map((id) => memberNameOf(members, id))),
              })
            : undefined;
    const progress = ((): readonly (string | undefined)[] => {
        switch (invite.status) {
            case "pending":
                return [
                    invite.lastSentAt !== null && invite.delivery === "sent"
                        ? words.sent({ when: agoText(invite.lastSentAt) })
                        : undefined,
                    waiting ? words.resendSoon : undefined,
                    uses,
                    joined,
                    expiresText(invite.expiresAt),
                ];
            case "accepted":
                return [
                    invite.acceptedBy !== null
                        ? words.acceptedBy({ name: memberNameOf(members, invite.acceptedBy) })
                        : words.accepted,
                    invite.acceptedAt !== null ? dayText(invite.acceptedAt) : undefined,
                ];
            case "revoked":
                return [
                    invite.revokedAt !== null
                        ? words.revoked({ day: dayText(invite.revokedAt) })
                        : undefined,
                    uses,
                    joined,
                ];
            case "expired":
                return [words.expiredOn({ day: dayText(invite.expiresAt) }), uses, joined];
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
