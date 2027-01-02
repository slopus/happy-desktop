import { desktopCloudNetworkWatch } from "./desktopCloudNetwork";
import { desktopCloudJournal } from "./desktopCloudJournal";
import type { CloudNetworkEvent } from "happy-desktop-state";
import { terminalDriverCreate, type AppHappyAgentSetup } from "happy-desktop-app";
import {
    serverAccessRefusalOf,
    connectHappyAgent,
    describeServerCompatibility,
    HappyAgentClient,
    happyAgentWorkspaceClientCreate,
    happyAgentProviderCredentialsApiCreate,
    happyAgentProviderSignInApiCreate,
    happyAgentCloudProvidersApiCreate,
    happyCloudRequestCreate,
    happyAgentClockStoreCreate,
    gptLiveRuntimeCreate,
    type GptLiveRuntime,
    type GptLiveRuntimeCreateOptions,
    happyAgentDebugLogStoreCreate,
    happyAgentWorkspaceStoreCreate,
    happyAgentConversationRetentionFor,
    happyAgentOnboardingStoreCreate,
    happyAgentMobileConnectorStoreCreate,
    welcomeStoreCreate,
    type WelcomeStore,
    type HappyAgentOnboardingStore,
    HappyAgentApiError,
    type MutationRejectedDelta,
    type HappyAgentWorkspaceClient,
    type HappyAgentActivity,
    type HappyAgentClockStore,
    type HappyAgentCloudHost,
    type HappyAgentCloudStore,
    type HappyAgentTeamsStore,
    type HappyAgentConnection,
    type HappyAgentConnectionSnapshot,
    type HappyAgentConnectionStore,
    type HappyAgentDebugLogInput,
    type HappyAgentDebugLogStore,
    type HappyAgentHost,
    type HappyAgentIntegrationStore,
    type HappyAgentMobileConnectorStore,
    type HappyAgentInstructionsStore,
    type HappyAgentModelPreferencePersistence,
    type HappyAgentModelStore,
    type HappyAgentProfileStore,
    type HappyAgentProviderUsageStore,
    type HappyAgentProvidersStore,
    type HappyAgentVoiceSettingsStore,
    type HappyAgentSecurityPolicyStore,
    type HappyAgentSecretsStore,
    type HappyAgentClusterSecretsStore,
    type HappyAgentArtifacts,
    type HappyAgentSearchStore,
    type HappyAgentSurfaces,
    type HappyAgentViewers,
    type HappyAgentViewersActivity,
    type HappyAgentSessionLocation,
    type HappyAgentWorkspaceMemoryDocument,
    type HappyAgentStickersAvailablePersistence,
    type HappyAgentWorkspaceMemoryPersistence,
    type QuestFoldsPersistence,
    type HappyAgentWorkspaceOutput,
    type HappyAgentWorkspaceStore,
    type HappyAgentPhonePairingHost,
    type HappyAgentThisComputerHost,
    type ServerCompatibility,
    type TerminalColorScheme,
    UserError,
    userEnvironmentReportRead,
    happyAgentProfileRead,
    happyAgentProfileWireSaved,
    happyAgentSidebarSplitOf,
    happyAgentSidebarWidgetOf,
} from "happy-desktop-state";
import {
    composerTypingFocusAtEnd,
    happyAgentWidgetCoreLoad,
    happyAgentWidgetFilePersistence,
    happyAgentWidgetPageStylePersistence,
    happyAgentWidgetPreamblePersistence,
    imageCropOpen,
} from "happy-desktop-ui";
import { desktopDeviceLocation } from "./desktopDeviceLocation";
import { desktopDeviceId, desktopEnvironmentWatch } from "./desktopEnvironment";
import { desktopScrollMemoryPersistence } from "./desktopScrollMemory";
import { desktopViewPreferencesPersistence } from "./desktopViewPreferences";
import { desktopWelcomePersistence } from "./desktopWelcome";
import { desktopOnboardingState, desktopOnboardingStateUpdate } from "./desktopOnboardingState";
import {
    desktopCloudOnboardingChatCompleted,
    desktopCloudOnboardingChatCompletedSubscribe,
} from "./desktopCloudOnboardingChatCompleted";
import {
    desktopCloudServerCreated,
    desktopCloudServerCreatedUpdate,
} from "./desktopCloudServerCreated";
import {
    desktopHappyMobileOnboardingSkip,
    desktopHappyMobileOnboardingSkipped,
} from "./desktopHappyMobileOnboarding";
import { happyAgentCatalogSourceCreate } from "./happyAgentCatalogSource";
import { happyAgentHostServicesCreate } from "./happyAgentHostServices";
import { happyAgentProfileSourceCreate } from "./happyAgentProfileSource";
import { happyAgentTranscriptConnectCreate } from "./happyAgentTranscriptSource";
import { happyAgentUsageSourceCreate } from "./happyAgentUsageSource";
import { cloudSignInListenerOf } from "./desktopCloudSignInListener";
import type {
    DesktopConfigStores,
    HappyAgentCloudObserve,
    HappyAgentConfigObserve,
    HappyAgentMobilePairingObserve,
} from "./desktopAnalytics";
import { t } from "happy-desktop-i18n";

declare const __HAPPY_RENDERER_VERSION__: string;

export interface HappyAgentProtocolMismatch {
    readonly message: string;
}

function protocolMismatchOf(
    compatibility: ServerCompatibility,
): HappyAgentProtocolMismatch | undefined {
    if (compatibility.status === "checking" || compatibility.status === "compatible")
        return undefined;
    return {
        message: describeServerCompatibility(compatibility),
    };
}

const WORKSPACE_MEMORY_PREFIX = "happy.happy-agent.workspace-memory.v1:";
const QUEST_FOLDS_PREFIX = "happy.happy-agent.quest-folds.v1:";
const STICKERS_AVAILABLE_PREFIX = "happy.happy-agent.stickers-available.v1:";
const RETRY_MS = 1_000;
/**
 * The longest the first sidebar waits for its channels, which stand above its tasks: drawn
 * without them, every task row moves down when they land.
 */
const CHANNELS_FIRST_MS = 300;
/** Read every sidebar conversation ahead on a Happy Agent daemon. */
const PRELOADED_SESSIONS = Number.POSITIVE_INFINITY;

export function workspaceMemoryPersistence(
    happyAgentId: string,
): HappyAgentWorkspaceMemoryPersistence {
    const key = `${WORKSPACE_MEMORY_PREFIX}${happyAgentId}`;
    return {
        read() {
            try {
                const value = localStorage.getItem(key);
                return value ? (JSON.parse(value) as HappyAgentWorkspaceMemoryDocument) : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(key, JSON.stringify(document));
            } catch {
                // Storage-denied windows retain the in-memory store for this run.
            }
        },
    };
}

/** Which quests and missions the reader folded, on this computer, for one server. */
function questFoldsPersistence(happyAgentId: string): QuestFoldsPersistence {
    const key = `${QUEST_FOLDS_PREFIX}${happyAgentId}`;
    return {
        read() {
            try {
                const value: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
                if (typeof value !== "object" || value === null) return undefined;
                return Object.fromEntries(
                    Object.entries(value).filter(
                        (entry): entry is [string, boolean] => typeof entry[1] === "boolean",
                    ),
                );
            } catch {
                return undefined;
            }
        },
        write(folds) {
            try {
                localStorage.setItem(key, JSON.stringify(folds));
            } catch {
                // Storage-denied windows keep the folds for this run.
            }
        },
    };
}

function stickersAvailablePersistence(
    happyAgentId: string,
): HappyAgentStickersAvailablePersistence {
    const key = `${STICKERS_AVAILABLE_PREFIX}${happyAgentId}`;
    return {
        read() {
            try {
                const value = localStorage.getItem(key);
                return value === null ? undefined : value === "true";
            } catch {
                return undefined;
            }
        },
        write(available) {
            try {
                localStorage.setItem(key, String(available));
            } catch {
                // Storage-denied windows learn it again from their first read.
            }
        },
    };
}

export interface HappyAgentSession {
    /** Supplies the existing authenticated connection only to the opt-in voice integration. */
    gptLiveRuntimeCreate(options: Omit<GptLiveRuntimeCreateOptions, "client">): GptLiveRuntime;
    readonly welcome: WelcomeStore;
    readonly onboarding: HappyAgentOnboardingStore;
    readonly connection: HappyAgentConnectionStore;
    readonly cloud: () => HappyAgentCloudStore;
    readonly teams: () => HappyAgentTeamsStore;
    readonly debugLog: HappyAgentDebugLogStore;
    readonly host: HappyAgentHost;
    readonly models: HappyAgentModelStore;
    readonly happyIntegration: () => HappyAgentIntegrationStore;
    /** Phones paired directly with this Happy Agent, and the pairing that adds one. */
    readonly mobileConnector: () => HappyAgentMobileConnectorStore;
    readonly profile: () => HappyAgentProfileStore | undefined;
    readonly providerUsage: HappyAgentProviderUsageStore | undefined;
    readonly providers: HappyAgentProvidersStore;
    readonly providerSignIn: () =>
        | import("happy-desktop-state").HappyAgentProviderSignInStore
        | undefined;
    readonly members: () => import("happy-desktop-state").HappyAgentMembersStore | undefined;
    readonly userProfile: (
        userId: string,
    ) => import("happy-desktop-state").HappyAgentUserProfileStore | undefined;
    readonly repositories: () =>
        | import("happy-desktop-state").HappyAgentRepositoriesStore
        | undefined;
    readonly compute: () => import("happy-desktop-state").HappyAgentComputeStore | undefined;
    readonly resourceNames: () =>
        | import("happy-desktop-state").HappyAgentResourceNamesStore
        | undefined;
    readonly tunnels: () => import("happy-desktop-state").HappyAgentTunnelsStore | undefined;
    readonly cloudDevices: () => import("happy-desktop-state").HappyCloudDevicesStore | undefined;
    /** One Happy Cloud computer's live system monitor, opened from Settings › Compute. */
    readonly computerMonitor: (
        computerId: string,
    ) => import("happy-desktop-state").HappyAgentSystemMonitorStore | undefined;
    readonly featureAvailability: () =>
        | import("happy-desktop-state").FeatureAvailabilityStore
        | undefined;
    readonly cloudTeams: () => import("happy-desktop-state").HappyCloudTeamsStore | undefined;
    readonly pipelines: () => import("happy-desktop-state").PipelinesStore | undefined;
    readonly handbook: () => import("happy-desktop-state").HappyAgentHandbookStore | undefined;
    readonly pipeline: (
        pipelineId: string,
    ) => import("happy-desktop-state").PipelineStore | undefined;
    readonly pipelineRun: (
        runId: string,
    ) => import("happy-desktop-state").PipelineRunStore | undefined;
    readonly pipelineNodeLog: (
        runId: string,
        nodeId: string,
    ) => import("happy-desktop-state").PipelineNodeLogStore | undefined;
    /** Everyone on the team, which names the people and agents pipelines credit. */
    readonly team: () => import("happy-desktop-state").HappyAgentTeamRoster;
    readonly messaging: HappyAgentWorkspaceClient["messaging"];
    readonly messagingChannel: HappyAgentWorkspaceClient["messagingChannel"];
    readonly messagingSide: HappyAgentWorkspaceClient["messagingSide"];
    readonly pageSide: HappyAgentWorkspaceClient["pageSide"];
    readonly messagingMedia?: (
        channelId: string,
        digest: string,
        variant?: "preview" | "poster",
    ) => string | undefined;
    readonly linkPreviews: HappyAgentWorkspaceClient["linkPreviews"];
    /** Where a link preview's picture is read, by its digest; the same proxy as messaging media. */
    readonly linkPreviewImage?: (digest: string) => string | undefined;
    readonly payments: () => import("happy-desktop-state").HappyAgentPaymentsStore | undefined;
    readonly onboardingSettings: () =>
        | import("happy-desktop-state").HappyAgentOnboardingSettingsStore
        | undefined;
    readonly checkouts: (
        agentId: string,
    ) => import("happy-desktop-state").HappyAgentCheckoutsStore | undefined;
    readonly taskCheckouts: (
        agentIds: readonly string[],
    ) => import("happy-desktop-state").HappyAgentCheckoutsStore | undefined;
    readonly cloudChatAccount: (
        agentId: string,
    ) => import("happy-desktop-state").HappyAgentCloudChatAccountStore | undefined;
    readonly taskRepositories: () =>
        | import("happy-desktop-state").HappyAgentTaskRepositoriesStore
        | undefined;
    readonly plugins: () => import("happy-desktop-state").HappyAgentPluginsStore | undefined;
    readonly skills: () => import("happy-desktop-state").HappyAgentSkillsStore;
    readonly genUiActions: () => import("happy-desktop-state").HappyAgentGenUiActions | undefined;
    readonly genUiActionResults: () =>
        | import("happy-desktop-state").HappyAgentGenUiActionResultsStore
        | undefined;
    readonly dailyUsage: () => import("happy-desktop-state").HappyAgentDailyUsageStore | undefined;
    readonly memberActivity: () =>
        | import("happy-desktop-state").HappyAgentMemberActivityStore
        | undefined;
    readonly cloudProviders: () =>
        | import("happy-desktop-state").HappyAgentCloudProvidersStore
        | undefined;
    readonly cloudUsage: () => import("happy-desktop-state").HappyAgentCloudUsageStore | undefined;
    readonly thisComputer: () =>
        | import("happy-desktop-state").HappyAgentThisComputerStore
        | undefined;
    readonly voiceSettings: HappyAgentVoiceSettingsStore;
    readonly taskSettings: () => import("happy-desktop-state").HappyAgentTaskSettingsStore;
    readonly surfaceSettings: () => import("happy-desktop-state").HappyAgentSurfaceSettingsStore;
    readonly workspace: HappyAgentWorkspaceStore;
    /**
     * The workspace of the pane beside the window's own, made the first time a
     * split shows. It is a workspace of its own over the same connection, so
     * each pane has its own open conversation, composer and side pane. What it
     * asks to open goes to the latest `output` given.
     */
    readonly workspaceBeside: (
        output: (event: HappyAgentWorkspaceOutput) => void,
    ) => HappyAgentWorkspaceStore;
    readonly instructions: HappyAgentInstructionsStore;
    readonly securityPolicy: HappyAgentSecurityPolicyStore;
    readonly secrets: () => HappyAgentSecretsStore;
    readonly clusterSecrets: () => HappyAgentClusterSecretsStore | undefined;
    /** Happy Cloud's access policies; undefined on a Happy Agent daemon. */
    readonly policies: () => import("happy-desktop-state").HappyAgentPoliciesStore | undefined;
    /** This Happy Agent's published artifacts, materialized as their surfaces open. */
    readonly artifacts: HappyAgentArtifacts;
    readonly spaces: () => import("happy-desktop-state").HappyAgentSpaces | undefined;
    readonly quests: () => import("happy-desktop-state").HappyAgentQuestsStore | undefined;
    /** Quests with their missions, tasks, feeds and boards, where the server has them. */
    readonly questMissions: () => import("happy-desktop-state").HappyAgentQuestMissions | undefined;
    readonly links: () => import("happy-desktop-state").HappyAgentLinksStore | undefined;
    readonly taskContents: () => import("happy-desktop-state").HappyAgentTaskContents | undefined;
    readonly teamProjects: () => import("happy-desktop-state").HappyAgentTeamProjects | undefined;
    /** The reader's feed on this Happy Agent, materialized as its surfaces open. */
    readonly feed: import("happy-desktop-state").HappyAgentFeed;
    /** Agents' live activities, on Happy Cloud; undefined elsewhere. */
    readonly activities: () => import("happy-desktop-state").HappyAgentActivities | undefined;
    /** What agents opened on their computers, on Happy Cloud; undefined elsewhere. */
    readonly previews: () => import("happy-desktop-state").HappyAgentPreviews | undefined;
    readonly automata: () => import("happy-desktop-state").HappyAgentAutomata | undefined;
    /** The team's memory, read only, on Happy Cloud; undefined elsewhere. */
    readonly teamMemory: () => import("happy-desktop-state").HappyAgentMemory | undefined;
    /** The server's widgets, on Happy Cloud; undefined elsewhere. */
    readonly widgets: () => import("happy-desktop-state").HappyAgentWidgets | undefined;
    readonly conversationReads: () =>
        | import("happy-desktop-state").HappyAgentConversationReadsStore
        | undefined;
    /** Whether a conversation or channel opens around one message (`capabilities.messageWindow`). */
    readonly messageWindowSupported: () => boolean;
    readonly reactionsSupported: () => boolean;
    readonly channelRepliesSupported: () => boolean;
    readonly channelForwardsSupported: () => boolean;
    /** The stickers the reader may send, on Happy Cloud; undefined elsewhere. */
    readonly stickers: () => import("happy-desktop-state").HappyAgentStickers | undefined;
    readonly sidebarSettings: () => import("happy-desktop-state").HappyAgentSidebarSettingsStore;
    readonly sidebarLayout: () =>
        | import("happy-desktop-state").HappyAgentSidebarLayoutStore
        | undefined;
    readonly sidebarLayoutOffered: () => boolean | undefined;
    readonly shares: () => import("happy-desktop-state").HappyAgentSharesStore | undefined;
    readonly peopleShare: () =>
        | import("happy-desktop-state").HappyAgentPeopleShareStore
        | undefined;
    readonly entityAvatars: () =>
        | import("happy-desktop-state").HappyAgentEntityAvatarsStore
        | undefined;
    readonly agentSettings: () => import("happy-desktop-state").HappyAgentAgentSettingsStore;
    readonly pictureCrop: () =>
        | import("happy-desktop-state").HappyAgentPictureCropStore
        | undefined;
    readonly messagePins: (
        conversation: import("happy-desktop-state").HappyMessagePinsConversation,
    ) => import("happy-desktop-state").HappyMessagePinsStore | undefined;
    readonly receipts: (
        conversation: import("happy-desktop-state").HappyReceiptsConversation,
    ) => import("happy-desktop-state").HappyReceiptsStore | undefined;
    readonly typing: (
        conversation: import("happy-desktop-state").HappyTypingConversation,
    ) => import("happy-desktop-state").HappyTypingStore | undefined;
    readonly userPresence: (
        userId: string,
    ) => import("happy-desktop-state").HappyUserPresenceStore | undefined;
    readonly ownStatus: () => import("happy-desktop-state").HappyOwnStatusStore | undefined;
    readonly locationSharing: () =>
        | import("happy-desktop-state").HappyLocationSharingStore
        | undefined;
    readonly deviceLocation: () =>
        | import("happy-desktop-state").HappyDeviceLocationStore
        | undefined;
    readonly activityInbox: () => import("happy-desktop-state").HappyInboxStore | undefined;
    readonly botConversationEnsure: (botId: string) => Promise<string | undefined>;
    /** Gen UI forms in chats, where the server serves them (`capabilities.forms`); undefined elsewhere. */
    readonly genUiForms: () => import("happy-desktop-state").HappyAgentGenUiFormsStore | undefined;
    /** Gen UI forms for automata's chats, on any Happy Cloud server; undefined elsewhere. */
    readonly automatonGenUiForms: () =>
        | import("happy-desktop-state").HappyAgentGenUiFormsStore
        | undefined;
    /** This Happy Agent's shared Surfaces, such as todo lists, materialized as they open. */
    readonly surfaces: HappyAgentSurfaces;
    /** Who else is looking at what this window shows, materialized as headers open. */
    readonly viewers: HappyAgentViewers;
    /** What this Happy Agent's search finds for the command palette's query. */
    readonly search: HappyAgentSearchStore;
    readonly clock: HappyAgentClockStore;
}

export interface HappyAgentSessionDeps {
    readonly conversationOpen: (
        location: HappyAgentSessionLocation,
        /** It takes the place of the address the window is on. */
        replace?: boolean,
    ) => Promise<void> | void;
    readonly groupOpen: (groupId: string) => void;
    /**
     * Takes a group gone from the host's catalog, or closed by the reader here,
     * out of this window's navigation. Every remembered place inside it goes
     * too, so no Back returns to a row that no longer exists.
     */
    readonly groupForget: (groupId: string) => void;
    /** Takes bot subtasks the host stopped listing out of this window's navigation. */
    readonly subtasksForget: (
        removed: readonly HappyAgentSessionLocation[],
        open: HappyAgentSessionLocation | undefined,
    ) => void;
    /** A reader-initiated act this connection's workspace finished. */
    readonly activity?: (activity: HappyAgentActivity) => void;
    readonly cloudNetworkEvent?: (event: CloudNetworkEvent) => void;
    /** Observes this connection's phone pairings while a pairing page shows them. */
    readonly mobilePairingObserve?: HappyAgentMobilePairingObserve;
    /** Observes a Happy Cloud server's setup and invites while they are shown. */
    readonly cloudObserve?: HappyAgentCloudObserve;
    /** Observes this connection's Settings and configuration stores while they are used. */
    readonly configObserve?: HappyAgentConfigObserve;
    /**
     * A top-level session on this connection finished a turn. Delegated
     * subagent runs never arrive here; whether the window says anything about
     * it is the owner's to decide.
     */
    readonly sessionFinished?: (sessionId: string, stillCurrent: () => boolean) => void;
    /**
     * Another person's message arrived in a channel or direct message on this
     * connection that notifies the reader. Whether the window says anything
     * about it is the owner's to decide.
     */
    readonly messagingMessageArrived?: (channelId: string) => void;
    /**
     * A channel the reader was in on this connection is no longer theirs:
     * left here, or removed, archived or deleted elsewhere.
     */
    readonly messagingChannelRemoved?: (channelId: string) => void;
    /** Announces that this connection's session is ready or has been replaced. */
    readonly changed: () => void;
    /** Another sign-in is now answering at the same Happy Cloud address. */
    readonly sessionChanged?: () => void;
    readonly unavailable?: (error: unknown) => void;
    readonly compatibility?: (mismatch: HappyAgentProtocolMismatch | undefined) => void;
}

export interface HappyAgentConnectionHandle {
    readonly configuration: Pick<HappyAgentConnection, "config" | "configSubscribe">;
    readonly setup: AppHappyAgentSetup | undefined;
    readonly sync: import("happy-desktop-state").HappyAgentSync;
    get(): HappyAgentSession | undefined;
    /**
     * Why this connection has nothing to hand over, when that is a failure. A
     * daemon that is merely still starting is not one: see `starting`.
     */
    failure(): string | undefined;
    /** The daemon is up and has said it is not finished starting yet. */
    starting(): boolean;
    dispose(): void;
}

/**
 * Whether the daemon refused because it has not finished starting.
 *
 * Happy Agent has its own word for this and sends it: `not_initialized` means the
 * daemon is up, listening, and not ready to answer for its contents yet. That is
 * a startup, not a failure, and reading it from the code the daemon sends is the
 * whole of the test — the sentence beside it is for people, and matching on it
 * would make Happy's boot depend on Happy Agent's wording.
 *
 * The chain is walked because the refusal reaches here wrapped: a catalog read
 * fails as a `UserError` carrying whatever actually refused as its cause.
 */
function daemonStarting(error: unknown): boolean {
    for (let current = error; current instanceof Error; current = current.cause) {
        if (current instanceof HappyAgentApiError && current.code === "not_initialized")
            return true;
    }
    return false;
}

function snapshotsEqual(
    left: HappyAgentConnectionSnapshot,
    right: HappyAgentConnectionSnapshot,
): boolean {
    return (
        left.connection === right.connection &&
        left.daemon === right.daemon &&
        left.version === right.version &&
        left.message === right.message &&
        left.attempt === right.attempt &&
        left.admitting === right.admitting &&
        left.drain === right.drain
    );
}

/** The product version the daemon last reported in its own health. */
function daemonVersionOf(connection: HappyAgentConnection): string | undefined {
    const compatibility = connection.compatibility();
    return compatibility.status === "checking" ? undefined : compatibility.serverVersion;
}

/**
 * How long a connection that was live may be out before anything says so. Most drops, a
 * deploy, a network handover or a window coming back from out of sight, are over well within
 * it; the feed reconnects underneath and writes wait for it, so saying "reconnecting" for each
 * would only be noise.
 */
const RECONNECT_QUIET_MS = 30_000;

/**
 * Projects the connection's managed update-feed lifecycle into the host
 * availability store. It opens no transport of its own: `/health` remains the
 * one startup gate inside `connectHappyAgent`, and the shared client owns
 * reconnect state. The version is the one the connection last read from the
 * daemon itself, which it reads again whenever a replacement starts answering.
 *
 * Once live, a drop is told only after it outlasts `RECONNECT_QUIET_MS`: until
 * then the store keeps saying connected, and `live()` is what says the feed is
 * actually down.
 */
function streamConnectionStoreCreate(connection: HappyAgentConnection): {
    readonly store: HappyAgentConnectionStore;
    /** Whether the feed is up right now, whatever the store still says. */
    readonly live: () => boolean;
    /** The connection read the daemon's health again. */
    readonly versionChanged: () => void;
} {
    const listeners = new Set<() => void>();
    const versioned = (
        next: Omit<HappyAgentConnectionSnapshot, "version">,
    ): HappyAgentConnectionSnapshot => {
        const version = daemonVersionOf(connection);
        return version === undefined ? next : { ...next, version };
    };
    // What the feed reports, and what the store says: the two differ only
    // while a drop is still within its quiet window.
    let actual: Omit<HappyAgentConnectionSnapshot, "version"> = {
        attempt: 0,
        connection: "connecting",
        daemon: "unknown",
    };
    let snapshot = versioned(actual);
    let sourceState: ReturnType<
        ReturnType<HappyAgentConnection["connectGroups"]>["state"]
    >["connection"] = "connecting";
    let disposed = false;
    let wasLive = false;
    let quietTimer: ReturnType<typeof setTimeout> | undefined;
    let quietSpent = false;

    const quietClear = (): void => {
        if (quietTimer !== undefined) clearTimeout(quietTimer);
        quietTimer = undefined;
    };

    const present = (): void => {
        let shown = actual;
        if (actual.connection === "connected" || sourceState === "closed" || !wasLive) {
            quietClear();
            quietSpent = false;
        } else if (!quietSpent) {
            quietTimer ??= setTimeout(() => {
                quietTimer = undefined;
                quietSpent = true;
                present();
            }, RECONNECT_QUIET_MS);
            // Still connected as far as anyone can tell, though a drain is said at once.
            shown = {
                attempt: 0,
                connection: "connected",
                daemon: "ready",
                ...(actual.admitting === false ? { admitting: false as const } : {}),
                ...(actual.drain === undefined ? {} : { drain: actual.drain }),
            };
        }
        const next = versioned(shown);
        if (snapshotsEqual(snapshot, next)) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const publish = (state: Omit<HappyAgentConnectionSnapshot, "version">): void => {
        actual = state;
        present();
    };

    const source = connection.connectGroups({
        onChange: (_projects, state) => {
            const previous = sourceState;
            sourceState = state.connection;
            // The daemon's own word that it takes nothing new, from its drain
            // until a replacement admits work, carried through every state.
            const admitting =
                state.admitting === false
                    ? {
                          admitting: false as const,
                          ...(state.drain === undefined ? {} : { drain: state.drain }),
                      }
                    : {};
            if (state.connection === "live") {
                wasLive = true;
                publish({ attempt: 0, connection: "connected", daemon: "ready", ...admitting });
                return;
            }
            if (state.connection === "connecting") {
                publish({ attempt: 0, connection: "connecting", daemon: "unknown", ...admitting });
                return;
            }
            const attempt =
                state.connection === "reconnecting" && previous !== "reconnecting"
                    ? actual.attempt + 1
                    : actual.attempt;
            publish({
                attempt,
                connection: "disconnected",
                daemon: "unknown",
                ...admitting,
                // A closed connection is a fact about this Happy Agent worth stating.
                // Reconnecting is not: the window's own header says the machine
                // is unreachable, and naming the transport that is retrying
                // tells a reader nothing they can act on.
                ...(state.connection === "closed"
                    ? { message: t().desktop.connection.closed }
                    : {}),
            });
        },
        onError: (error) => {
            publish({
                attempt: Math.max(1, actual.attempt),
                connection: "disconnected",
                daemon: "unknown",
                ...(actual.admitting === false ? { admitting: false as const } : {}),
                ...(actual.drain === undefined ? {} : { drain: actual.drain }),
                message: error instanceof Error ? error.message : String(error),
            });
        },
    });

    const store: HappyAgentConnectionStore = {
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        retry: () => connection.retry(),
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            quietClear();
            source.close();
            listeners.clear();
        },
    };
    return {
        store,
        live: () => actual.connection === "connected",
        versionChanged: () => {
            if (!disposed) present();
        },
    };
}

/**
 * Opens the local daemon's Happy Agent connection and composes its live product
 * state with the small set of services that remain owned by the desktop host.
 */
export function happyAgentConnectionOpen(input: {
    readonly initialAgentId?: string | undefined;
    /** The local desktop pairs Happy Mobile through the guided setup. */
    readonly guidedMobileSetup?: boolean;
    /**
     * Whether product stores wait for the member's profile. A remote Happy
     * Agent may be a team that authorizes nothing else until one exists; the
     * machine's own Happy Agent is solo and never asks for one.
     */
    readonly memberProfileRequired: boolean;
    readonly cloudHost: HappyAgentCloudHost;
    readonly host: HappyAgentHost;
    readonly deps: HappyAgentSessionDeps;
    readonly modelPreferencePersistence: HappyAgentModelPreferencePersistence;
    readonly happyAgentId: string;
    /**
     * Where the daemon answers. The proxy forwards the daemon's own `/v0`
     * namespace as it stands, so this one origin serves the protocol client,
     * the catalog, and the desktop-local host routes alike.
     */
    readonly happyAgentHttpUrl: string;
    readonly client?: HappyAgentClient;
    /** What `client` sends through, for the routes it does not name; the page's own by default. */
    readonly apiFetch?: typeof globalThis.fetch;
    readonly hostServicesUrl?: string;
    /** Whether this computer's USB devices and ports can be bridged to this Happy Agent. */
    readonly deviceBridges?: boolean;
    /** The shell's runner for this computer, when this is a Happy Cloud server and it has one. */
    readonly thisComputerHost?: HappyAgentThisComputerHost;
    /** The shell's way to sign a phone in to this Happy Cloud server, from setup's phone step. */
    readonly phonePairingHost?: HappyAgentPhonePairingHost;
    /** Drops this Happy Cloud server from the window, after leaving or deleting it. */
    readonly cloudServer?: { readonly name: string; readonly forget: () => Promise<void> };
    /** Whether this is a Happy Cloud server, in the desktop or on the web. */
    readonly happyCloud?: boolean;
    /**
     * The window's appearance right now, read again for every terminal this
     * connection opens. A terminal is started in it and keeps it afterwards.
     */
    readonly terminalColorScheme: () => TerminalColorScheme;
    /** Whether the person is at this window, for what it tells the Happy Agent it views. */
    readonly viewersActivity?: HappyAgentViewersActivity;
    /**
     * Present in a window that shows one conversation: it keeps its own record
     * of where the reader was, and reads no other conversation ahead.
     */
    readonly workspaceMemory?: HappyAgentWorkspaceMemoryPersistence;
}): HappyAgentConnectionHandle {
    let disposed = false;
    let session: HappyAgentSession | undefined;
    /** Waiting for the product stores, which come with the model catalog. */
    const sessionWaiters: (() => void)[] = [];
    let sessionConnection: ReturnType<typeof streamConnectionStoreCreate> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let compatibilityFailure: string | undefined;
    let catalogFailure: string | undefined;
    let catalogStarting = false;
    const { store: debugLog, writer: debugLogWriter } = happyAgentDebugLogStoreCreate();
    const debugEntry = (entry: HappyAgentDebugLogInput): void => debugLogWriter.entryAppend(entry);
    debugEntry({
        detail: JSON.stringify({ happyAgentHttpUrl: input.happyAgentHttpUrl }, null, 2),
        level: "info",
        message: "Opening local Happy Agent connection",
        source: "connection",
    });
    const apiFetch: typeof globalThis.fetch =
        input.apiFetch ?? ((target, init) => fetch(target, init));
    const directClient =
        input.client ??
        new HappyAgentClient({
            endpoint: input.happyAgentHttpUrl,
            token: "happy-local-capability",
            fetch: apiFetch,
            vaultsApi: input.happyCloud === true,
        });
    const mutationListeners = new Set<(rejection: MutationRejectedDelta) => void>();
    // The Electron window has the desktop bridge; any other renderer is a browser tab.
    const deviceKind = window.happyDesktop === undefined ? "web" : "desktop";
    const environment = () =>
        userEnvironmentReportRead({
            deviceId: desktopDeviceId(),
            deviceKind,
            languages: navigator.languages,
            now: new Date(),
        });
    // A window that shows one conversation leaves this device's location to the main one.
    const deviceLocation = input.workspaceMemory
        ? undefined
        : desktopDeviceLocation(window, input.happyAgentId, environment);
    const agentConnection: HappyAgentConnection = connectHappyAgent({
        client: directClient,
        endpoint: input.happyAgentHttpUrl,
        token: "happy-local-capability",
        fetch: apiFetch,
        memberProfileRequired: input.memberProfileRequired,
        happyCloud: input.happyCloud === true,
        ...(input.happyCloud && input.initialAgentId
            ? { initialAgentId: input.initialAgentId }
            : {}),
        ...(input.happyCloud && deviceKind === "desktop" && typeof indexedDB !== "undefined"
            ? {
                  cloudJournal: (identity) => desktopCloudJournal(input.happyAgentId, identity),
              }
            : {}),
        ...(input.happyCloud && input.deps.cloudNetworkEvent
            ? { cloudNetworkEvent: input.deps.cloudNetworkEvent }
            : {}),
        // A cloud sidebar can list hundreds of chats. Reading their histories and agent
        // snapshots takes two requests apiece. Leave them to explicit prefetch and open.
        preloadedSessions: input.happyCloud || input.workspaceMemory ? 0 : PRELOADED_SESSIONS,
        environment,
        onDebugEntry: debugEntry,
        onMutationRejected: (rejection) => {
            for (const listener of mutationListeners) listener(rejection);
        },
        onCompatibilityChange: (compatibility) => {
            if (disposed) return;
            const mismatch = protocolMismatchOf(compatibility);
            compatibilityFailure = mismatch?.message;
            // A replacement daemon reports its own version here, and Settings
            // follows the daemon this window is connected to.
            sessionConnection?.versionChanged();
            input.deps.compatibility?.(mismatch);
            input.deps.changed();
        },
        onTopLevelSessionFinished: (sessionId, stillCurrent) => {
            if (!disposed) input.deps.sessionFinished?.(sessionId, stillCurrent);
        },
    });
    const cloudUnwatch =
        input.happyCloud && window.document
            ? desktopCloudNetworkWatch(
                  window,
                  () => sessionConnection?.live() === true,
                  (attempt) =>
                      attempt === "restart" ? agentConnection.retry() : agentConnection.resume(),
              )
            : undefined;
    const environmentUnwatch = desktopEnvironmentWatch(window, agentConnection.environmentCheck);
    const profile = happyAgentProfileSourceCreate(
        directClient,
        agentConnection.sync,
        () => {
            if (!session) agentConnection.retry();
        },
        apiFetch,
    );
    const catalogSource = happyAgentCatalogSourceCreate(agentConnection, input.happyAgentHttpUrl);
    const hostServices = happyAgentHostServicesCreate(
        input.hostServicesUrl ?? input.happyAgentHttpUrl,
        input.happyAgentHttpUrl,
        { deviceBridges: input.deviceBridges ?? false, happyCloud: input.happyCloud === true },
    );
    const welcome = welcomeStoreCreate(desktopWelcomePersistence(input.happyAgentId));
    // A Happy Cloud server is reached through Happy Cloud's own welcome, so it
    // opens on the server rather than introducing Happy from scratch again.
    if (input.cloudServer && !welcome.get().welcomeAcknowledged) welcome.welcomeAcknowledge();
    // One clock and one mobile connector per Happy Agent: onboarding and
    // Settings show the same pairing, and both count its codes down.
    const clock = happyAgentClockStoreCreate();
    const pairingObserve = input.deps.mobilePairingObserve;
    /** A Settings or configuration store, observed for analytics where it listens. */
    function configObserved<K extends keyof DesktopConfigStores>(
        kind: K,
        store: DesktopConfigStores[K],
    ): DesktopConfigStores[K];
    function configObserved<K extends keyof DesktopConfigStores>(
        kind: K,
        store: DesktopConfigStores[K] | undefined,
    ): DesktopConfigStores[K] | undefined;
    function configObserved<K extends keyof DesktopConfigStores>(
        kind: K,
        store: DesktopConfigStores[K] | undefined,
    ): DesktopConfigStores[K] | undefined {
        const observe = input.deps.configObserve;
        return store && observe ? observe.store(kind, store) : store;
    }
    const connectorStore = happyAgentMobileConnectorStoreCreate({
        client: directClient,
        sync: agentConnection.sync,
    });
    const mobileConnector = pairingObserve?.connector(connectorStore) ?? connectorStore;
    /** Settings' Happy Mobile store, observed once for the connection. */
    let happyIntegration: HappyAgentIntegrationStore | undefined;
    // Happy Cloud's own routes, over the same transport as the daemon's.
    const cloudRequest = input.happyCloud
        ? happyCloudRequestCreate({
              endpoint: directClient.endpoint,
              token: "happy-local-capability",
              fetch: apiFetch,
          })
        : undefined;
    /** Setup was done in the server's onboarding chat here: the landing moves on by itself. */
    const inChat = (): boolean =>
        desktopCloudOnboardingChatCompleted(input.happyAgentId) !== undefined;
    const cachedOnboarding = desktopOnboardingState(input.happyAgentId);
    const onboardingStore = happyAgentOnboardingStoreCreate(directClient, agentConnection.sync, {
        setupActive: input.happyAgentId !== "local" && welcome.get().welcomeAcknowledged,
        ...(cachedOnboarding ? { initialState: cachedOnboarding } : {}),
        onStateChange: (state) => desktopOnboardingStateUpdate(input.happyAgentId, state),
        mobileSkipped: desktopHappyMobileOnboardingSkipped(input.happyAgentId),
        onMobileSkip: () => desktopHappyMobileOnboardingSkip(input.happyAgentId),
        // Every Happy Agent's setup asks whether Happy is on the phone first.
        guidedMobileSetup: true,
        mobileConnector,
        ...(cloudRequest
            ? {
                  cloudRequest,
                  onSessionChanged: input.deps.sessionChanged,
                  ...(input.thisComputerHost
                      ? {
                            thisComputer: () => client.thisComputer(),
                            linksComputer: input.thisComputerHost.works,
                        }
                      : {}),
                  ...(input.phonePairingHost ? { phonePairing: input.phonePairingHost } : {}),
                  plugins: () => client.plugins(),
                  creator: () => desktopCloudServerCreated(input.happyAgentId),
                  chiefStartsBySelf: inChat,
                  ...(input.deps.cloudObserve
                      ? {
                            onCompleted: input.deps.cloudObserve.onboardingCompleted,
                            onChatActivity: input.deps.cloudObserve.onboardingChatActivity,
                        }
                      : {}),
                  onFinished: async (landing, signal) => {
                      // The workspace and its route are published when the model
                      // catalog loads. The last onboarding step stays visible meanwhile.
                      await client.models.load();
                      // A completion read at start may be answered before the
                      // stores the catalog brings are made.
                      if (!session)
                          await new Promise<void>((resolve) => sessionWaiters.push(resolve));
                      signal.throwIfAborted();
                      if (!session) throw new Error(t().desktop.connection.conversationOpenFailed);
                      await session.workspace.onboardingConversationOpen(
                          landing.agentId,
                          input.deps.conversationOpen,
                          signal,
                      );
                      desktopCloudServerCreatedUpdate(input.happyAgentId, false);
                  },
              }
            : {}),
    });
    const onboardingPaired = pairingObserve
        ? { ...onboardingStore, mobile: pairingObserve.onboarding(onboardingStore.mobile) }
        : onboardingStore;
    const cloudObserve = cloudRequest ? input.deps.cloudObserve : undefined;
    if (cloudRequest)
        // Who the reader is here: their user, absent until their first
        // profile save, and whether they are an owner.
        cloudObserve?.viewerSource(async () => {
            const [userId, permissions] = await Promise.all([
                happyAgentProfileRead(directClient).then(
                    ({ profile }) =>
                        happyAgentProfileWireSaved(profile) && profile.userId
                            ? profile.userId
                            : undefined,
                    (error: unknown) => {
                        // A member with no saved profile is refused one: no user
                        // yet. Any other failure is no answer, and is asked again.
                        if (
                            error instanceof HappyAgentApiError &&
                            error.code === "profile_required"
                        )
                            return undefined;
                        throw error;
                    },
                ),
                cloudRequest("GET", "v0/permissions"),
            ]);
            const owner =
                typeof permissions === "object" && permissions !== null
                    ? (permissions as { readonly owner?: unknown }).owner
                    : undefined;
            return {
                ...(userId ? { userId } : {}),
                // Anything but a boolean leaves the role unknown.
                ...(typeof owner === "boolean" ? { owner } : {}),
            };
        });
    /** Settings' Members store, observed once for the connection. */
    let membersObserved:
        | {
              readonly store: import("happy-desktop-state").HappyAgentMembersStore;
              readonly observed: import("happy-desktop-state").HappyAgentMembersStore;
          }
        | undefined;
    const membersOf = (): import("happy-desktop-state").HappyAgentMembersStore | undefined => {
        const store = client.members();
        if (!store || !cloudObserve) return store;
        if (membersObserved?.store !== store)
            membersObserved = { store, observed: cloudObserve.members(store) };
        return membersObserved.observed;
    };
    const client: HappyAgentWorkspaceClient = happyAgentWorkspaceClientCreate({
        client: directClient,
        // Cloud web authenticates same-origin reads with the edge's cookies. Desktop's
        // normal connection proxy attaches the remote credential outside this document.
        spaceTransport: {
            request: happyCloudRequestCreate({
                endpoint: directClient.endpoint,
                token: "happy-local-capability",
                fetch: (url, init) =>
                    apiFetch(url, { ...init, redirect: "error", referrerPolicy: "no-referrer" }),
            }),
            response: (path, init) => {
                const headers = new Headers(init.headers);
                headers.set("authorization", "Bearer happy-local-capability");
                return apiFetch(`${directClient.endpoint.replace(/\/$/u, "")}/${path}`, {
                    ...init,
                    headers,
                });
            },
        },
        providerCredentials: happyAgentProviderCredentialsApiCreate({
            endpoint: directClient.endpoint,
            token: "happy-local-capability",
            fetch: apiFetch,
        }),
        providerSignIn: {
            api: happyAgentProviderSignInApiCreate({
                endpoint: directClient.endpoint,
                token: "happy-local-capability",
                fetch: apiFetch,
            }),
            // Only the desktop window on the daemon's own computer can finish a
            // sign-in whose page the daemon serves there.
            daemonLocal:
                input.happyAgentId === "local" &&
                input.happyCloud !== true &&
                window.happyDesktop !== undefined,
        },
        ...(input.thisComputerHost ? { thisComputerHost: input.thisComputerHost } : {}),
        ...(cloudRequest
            ? {
                  cloudRequest,
                  cloudProviders: happyAgentCloudProvidersApiCreate(
                      cloudRequest,
                      directClient.endpoint,
                  ),
                  cloudProvidersRead: onboardingStore.connectionsRecheck,
                  ...((listener) => (listener ? { cloudSignInListener: listener } : {}))(
                      cloudSignInListenerOf(window.happyDesktop),
                  ),
                  messagingMessageArrived: (channelId) => {
                      if (!disposed) input.deps.messagingMessageArrived?.(channelId);
                  },
                  messagingChannelRemoved: (channelId) => {
                      if (!disposed) input.deps.messagingChannelRemoved?.(channelId);
                  },
                  messagingFileSave: (data, name) => {
                      const url = URL.createObjectURL(data);
                      const link = document.createElement("a");
                      link.href = url;
                      link.download = name;
                      link.click();
                      setTimeout(() => URL.revokeObjectURL(url), 30_000);
                  },
              }
            : {
                  // A Happy Agent keeps the sidebar's layout as Happy Cloud does.
                  sidebarLayoutRequest: happyCloudRequestCreate({
                      endpoint: directClient.endpoint,
                      token: "happy-local-capability",
                      fetch: apiFetch,
                  }),
              }),
        ...(input.cloudServer
            ? {
                  cloudServer: {
                      serverName: input.cloudServer.name,
                      request: happyCloudRequestCreate({
                          endpoint: directClient.endpoint,
                          token: "happy-local-capability",
                          fetch: apiFetch,
                      }),
                      serverForget: input.cloudServer.forget,
                  },
              }
            : {}),
        guidedMobileSetup: input.guidedMobileSetup,
        mobileConnector,
        cloudHost: input.cloudHost,
        connection: agentConnection,
        hostServices,
        modelPreferencePersistence: input.modelPreferencePersistence,
        workspaceMemoryPersistence:
            input.workspaceMemory ?? workspaceMemoryPersistence(input.happyAgentId),
        stickersAvailablePersistence: stickersAvailablePersistence(input.happyAgentId),
        questFolds: questFoldsPersistence(input.happyAgentId),
        widgetCore: happyAgentWidgetCoreLoad,
        widgetPreamblePersistence: happyAgentWidgetPreamblePersistence,
        widgetFilePersistence: happyAgentWidgetFilePersistence,
        widgetPageStylePersistence: happyAgentWidgetPageStylePersistence,
        catalogSource,
        profileActions: profile.actions,
        profilePhotoCodec: { open: imageCropOpen },
        profileSource: profile.source,
        providerUsageSource: happyAgentUsageSourceCreate(directClient, agentConnection.sync),
        // The same route on a Happy Agent and on Happy Cloud, both of which say in
        // their health whether they serve it. One that says it does not is not asked;
        // one that has not said yet is asked, and a 404 ends it the same way.
        dailyUsageRead: async (days: number, tz: string) => {
            const health = agentConnection.sync.health();
            if (health !== undefined && health.capabilities?.dailyUsage !== true)
                throw new UserError(t().desktop.connection.noDailyUsageAgent, "not_found");
            try {
                return await directClient.getDailyUsage({ days, tz });
            } catch (error) {
                if (error instanceof HappyAgentApiError && error.status === 404)
                    throw new UserError(
                        t().desktop.connection.noDailyUsageServer,
                        "not_found",
                        error,
                    );
                throw error;
            }
        },
        transcriptConnect: happyAgentTranscriptConnectCreate(agentConnection),
        transcriptPrefetch: (sessionId) => agentConnection.prefetchSession(sessionId),
        connectMutationSubscribe: (listener) => {
            mutationListeners.add(listener);
            return () => mutationListeners.delete(listener);
        },
        terminalDriverCreate,
        terminalColorScheme: input.terminalColorScheme,
        ...(input.viewersActivity ? { viewersActivity: input.viewersActivity } : {}),
        viewersDeviceKind: deviceKind,
        viewersDeviceId: desktopDeviceId(),
        ...(deviceLocation ? { deviceLocation } : {}),
        // Who answered a GenUI Form, and from where, is kept with the answer.
        formsDevice: {
            deviceId: desktopDeviceId(),
            platform: deviceKind,
            appVersion: __HAPPY_RENDERER_VERSION__,
        },
        // Chromium's own viewer shows a PDF inline when this window has one;
        // anything else is offered as a download.
        artifactDocumentInline: (mimeType) =>
            mimeType === "application/pdf" && navigator.pdfViewerEnabled,
    });
    // Observing Cloud onboarding reads the computer store, which needs this client.
    const onboarding = cloudObserve?.onboarding(onboardingPaired) ?? onboardingPaired;
    // A chat completed after setup finished still lands in the Chief of Staff's conversation.
    const onboardingChatLand = desktopCloudOnboardingChatCompletedSubscribe(
        input.happyAgentId,
        onboarding.onboardingChatCompleted,
    );
    // Keep account authentication subscribed for this connection's lifetime so
    // browser callbacks are handled even when Settings is closed or reloading.
    const cloudStore = configObserved("cloud", client.cloud());
    const profileStore = configObserved("profile", client.profile());
    const accountKeepWarm: (() => void)[] = [];
    const setup: AppHappyAgentSetup | undefined = profileStore
        ? {
              welcome,
              onboarding,
              profile: profileStore,
              clock,
              retry: () => agentConnection.retry(),
              ...(cloudRequest
                  ? {
                        cloudProviders: () =>
                            configObserved("cloudProviders", client.cloudProviders()),
                        plugins: () => configObserved("plugins", client.plugins()),
                        payments: () => configObserved("payments", client.payments()),
                        providers: () => configObserved("providers", client.providers()),
                    }
                  : {}),
          }
        : undefined;

    let workspace: HappyAgentWorkspaceStore | undefined;
    let workspaceKeepWarm: (() => void) | undefined;
    /**
     * Puts a draft opened again on top of the shown space's recents, where a new
     * draft stands; a pinned one stays in its widget, and one in a split there.
     */
    const draftReopened = (taskId: string): void => {
        const layout = disposed ? undefined : client.sidebarLayout();
        const key = `task:${taskId}` as const;
        const space = layout?.get().space;
        if (
            layout &&
            space &&
            space.recents[0] !== key &&
            !happyAgentSidebarWidgetOf(space, key) &&
            !happyAgentSidebarSplitOf(space, key)
        )
            layout.itemMove(key, null, null);
    };
    let besideWorkspace: HappyAgentWorkspaceStore | undefined;
    let besideOutput: ((event: HappyAgentWorkspaceOutput) => void) | undefined;
    const workspaceBeside = (
        output: (event: HappyAgentWorkspaceOutput) => void,
    ): HappyAgentWorkspaceStore => {
        besideOutput = output;
        // Arrangements and reading places are kept apart from the window's own
        // pane, whose record this one would otherwise write over.
        const kept = `${input.happyAgentId}:beside`;
        besideWorkspace ??= happyAgentWorkspaceStoreCreate(client, {
            host: input.host,
            viewPreferences: desktopViewPreferencesPersistence(kept),
            scrollMemory: desktopScrollMemoryPersistence(kept),
            output: (event) => {
                if (event.type === "activityRecorded") input.deps.activity?.(event.activity);
                else if (event.type === "taskDraftReopened") draftReopened(event.taskId);
                else besideOutput?.(event);
            },
        });
        return besideWorkspace;
    };
    let modelsLoading = false;
    let channelsFirst: Promise<void> | undefined;
    const modelsLoad = (): void => {
        retry = undefined;
        const startup = onboarding.get();
        if (
            disposed ||
            session ||
            modelsLoading ||
            !startup.available ||
            !startup.state ||
            (input.memberProfileRequired &&
                !startup.state.completed &&
                !startup.state.steps.profile.done) ||
            startup.error
        )
            return;
        // This is the first authorized opportunity to load the workspace — for
        // a team member, once their profile exists. Warm its empty state and
        // bot catalog alongside models, while onboarding is still on the steps
        // before first-project setup.
        if (!workspace) {
            workspace = happyAgentWorkspaceStoreCreate(client, {
                host: input.host,
                viewPreferences: desktopViewPreferencesPersistence(input.happyAgentId),
                scrollMemory: desktopScrollMemoryPersistence(input.happyAgentId),
                // How many conversations just left this window keeps mounted is a
                // property of the machine it runs on, which only the browser can say.
                conversationRetention: happyAgentConversationRetentionFor(
                    (navigator as Navigator & { readonly deviceMemory?: number }).deviceMemory,
                ),
                output: (event) => {
                    switch (event.type) {
                        case "conversationOpenRequested": {
                            const opened = event.replace
                                ? input.deps.conversationOpen(event.location, true)
                                : input.deps.conversationOpen(event.location);
                            const appended = event.draftAppended;
                            // Text added from outside the conversation is
                            // written on from where it ends.
                            void Promise.resolve(opened).then(
                                () => {
                                    if (appended !== undefined) composerTypingFocusAtEnd(appended);
                                },
                                () => undefined,
                            );
                            return;
                        }
                        case "groupOpenRequested":
                            input.deps.groupOpen(event.groupId);
                            return;
                        // Closed here, the reader leaves in the same frame;
                        // the host's later confirmation finds nothing to move.
                        case "groupCloseRequested":
                        case "groupRemoved":
                            input.deps.groupForget(event.groupId);
                            return;
                        case "subtasksRemoved":
                            input.deps.subtasksForget(event.removed, event.open);
                            return;
                        case "taskDraftReopened":
                            draftReopened(event.taskId);
                            return;
                        case "activityRecorded":
                            input.deps.activity?.(event.activity);
                            return;
                    }
                },
            });
            workspaceKeepWarm = workspace.subscribe(() => undefined);
            // The channel list is followed with no sidebar showing it, so a
            // person's message is heard on a server that is not selected; read
            // beside the models, it is there when the tasks are.
            const messaging = input.deps.messagingMessageArrived ? client.messaging() : undefined;
            if (messaging)
                channelsFirst = new Promise((resolve) => {
                    const settled = (): void => {
                        if (messaging.get().status !== "loading") resolve();
                    };
                    accountKeepWarm.push(messaging.subscribe(settled));
                    setTimeout(resolve, CHANNELS_FIRST_MS);
                });
        }
        const preparedWorkspace = workspace;
        modelsLoading = true;
        debugEntry({
            level: "info",
            message: "Loading model catalog",
            source: "catalog",
        });
        void Promise.all([client.models.load(), channelsFirst]).then(
            ([modelSnapshot]) => {
                modelsLoading = false;
                if (disposed) return;
                accountKeepWarm.push(cloudStore.subscribe(() => undefined));
                debugEntry({
                    detail: JSON.stringify(
                        {
                            models: modelSnapshot.catalog.providers.reduce(
                                (count, provider) => count + provider.models.length,
                                0,
                            ),
                            providers: modelSnapshot.catalog.providers.length,
                        },
                        null,
                        2,
                    ),
                    level: "info",
                    message: "Model catalog loaded",
                    source: "catalog",
                });
                sessionConnection = streamConnectionStoreCreate(agentConnection);
                session = {
                    gptLiveRuntimeCreate: (options) =>
                        gptLiveRuntimeCreate({
                            ...options,
                            client: () => (disposed ? undefined : directClient),
                        }),
                    welcome,
                    onboarding,
                    cloud: () => cloudStore,
                    teams: () => client.teams(),
                    connection: sessionConnection.store,
                    debugLog,
                    host: input.host,
                    happyIntegration: () =>
                        (happyIntegration ??= configObserved(
                            "happyIntegration",
                            pairingObserve
                                ? pairingObserve.integration(client.happyIntegration())
                                : client.happyIntegration(),
                        )),
                    mobileConnector: () =>
                        configObserved("mobileConnector", client.mobileConnector()),
                    models: client.models,
                    profile: () => profileStore,
                    providerUsage: client.providerUsage(),
                    providers: configObserved("providers", client.providers()),
                    providerSignIn: () => configObserved("providerSignIn", client.providerSignIn()),
                    thisComputer: () => client.thisComputer(),
                    cloudProviders: () => configObserved("cloudProviders", client.cloudProviders()),
                    cloudUsage: () => client.cloudUsage(),
                    repositories: () => configObserved("repositories", client.repositories()),
                    compute: () => configObserved("compute", client.compute()),
                    resourceNames: () => client.resourceNames(),
                    tunnels: () => configObserved("tunnels", client.tunnels()),
                    cloudDevices: () => client.cloudDevices(),
                    computerMonitor: (computerId) => client.computerMonitor(computerId),
                    featureAvailability: () => client.featureAvailability(),
                    cloudTeams: () => configObserved("cloudTeams", client.cloudTeams()),
                    pipelines: () => client.pipelines(),
                    handbook: () => client.handbook(),
                    pipeline: (pipelineId) => client.pipeline(pipelineId),
                    pipelineRun: (runId) => client.pipelineRun(runId),
                    pipelineNodeLog: (runId, nodeId) => client.pipelineNodeLog(runId, nodeId),
                    team: () => client.team(),
                    onboardingSettings: () =>
                        configObserved("onboardingSettings", client.onboardingSettings()),
                    payments: () => configObserved("payments", client.payments()),
                    plugins: () => configObserved("plugins", client.plugins()),
                    skills: () => client.skills(),
                    genUiActions: () => client.genUiActions(),
                    genUiActionResults: () => client.genUiActionResults(),
                    dailyUsage: () => client.dailyUsage(),
                    memberActivity: () => client.memberActivity(),
                    members: membersOf,
                    messaging: () => client.messaging(),
                    messagingChannel: (channelId) => client.messagingChannel(channelId),
                    messagingSide: (channelId) => client.messagingSide(channelId),
                    pageSide: (page) => client.pageSide(page),
                    ...(cloudRequest &&
                    (new URL(directClient.endpoint).hostname === "happy-agent" ||
                        new URL(directClient.endpoint).origin === window.location.origin)
                        ? {
                              // The registered renderer proxy authenticates each native media
                              // request and forwards Range; in the web app the server is the
                              // page's own origin and its cookie does. These addresses contain
                              // no credential.
                              messagingMedia: (
                                  channelId: string,
                                  digest: string,
                                  variant?: "preview" | "poster",
                              ) =>
                                  `${directClient.endpoint.replace(/\/$/u, "")}/v0/messaging/channels/${encodeURIComponent(channelId)}/files/${encodeURIComponent(digest)}${variant ? `?variant=${variant}` : ""}`,
                          }
                        : {}),
                    ...(cloudRequest && new URL(directClient.endpoint).hostname === "happy-agent"
                        ? {
                              linkPreviewImage: (digest: string) =>
                                  `${directClient.endpoint.replace(/\/$/u, "")}/v0/link-previews/images/${encodeURIComponent(digest)}`,
                          }
                        : {}),
                    linkPreviews: () => client.linkPreviews(),
                    userProfile: (userId) => client.userProfile(userId),
                    checkouts: (agentId) => client.checkouts(agentId),
                    taskCheckouts: (agentIds) => client.taskCheckouts(agentIds),
                    cloudChatAccount: (agentId) => client.cloudChatAccount(agentId),
                    taskRepositories: () => client.taskRepositories(),
                    voiceSettings: configObserved("voiceSettings", client.voiceSettings()),
                    taskSettings: () => configObserved("taskSettings", client.taskSettings()),
                    surfaceSettings: () =>
                        configObserved("surfaceSettings", client.surfaceSettings()),
                    workspace: preparedWorkspace,
                    workspaceBeside,
                    instructions: client.instructions(),
                    securityPolicy: client.securityPolicy(),
                    secrets: () => configObserved("secrets", client.secrets()),
                    clusterSecrets: () => configObserved("clusterSecrets", client.clusterSecrets()),
                    policies: () => configObserved("policies", client.policies()),
                    artifacts: client.artifacts(),
                    spaces: () => client.spaces(),
                    quests: () => client.quests(),
                    questMissions: () => client.questMissions(),
                    links: () => client.links(),
                    taskContents: () => client.taskContents(),
                    teamProjects: () => client.teamProjects(),
                    feed: client.feed(),
                    activities: () => client.activities(),
                    previews: () => client.previews(),
                    automata: () => client.automata(),
                    teamMemory: () => client.teamMemory(),
                    widgets: () => client.widgets(),
                    conversationReads: () => client.conversationReads(),
                    messageWindowSupported: () => client.messageWindowSupported(),
                    reactionsSupported: () => client.reactionsSupported(),
                    channelRepliesSupported: () => client.channelRepliesSupported(),
                    channelForwardsSupported: () => client.channelForwardsSupported(),
                    stickers: () => client.stickers(),
                    sidebarSettings: () => client.sidebarSettings(),
                    sidebarLayout: () => client.sidebarLayout(),
                    sidebarLayoutOffered: () => client.sidebarLayoutOffered(),
                    shares: () => client.shares(),
                    peopleShare: () => client.peopleShare(),
                    entityAvatars: () => client.entityAvatars(),
                    agentSettings: () => client.agentSettings(),
                    pictureCrop: () => client.pictureCrop(),
                    messagePins: (conversation) => client.messagePins(conversation),
                    receipts: (conversation) => client.receipts(conversation),
                    typing: (conversation) => client.typing(conversation),
                    userPresence: (userId) => client.userPresence(userId),
                    ownStatus: () => client.ownStatus(),
                    locationSharing: () => client.locationSharing(),
                    deviceLocation: () => client.deviceLocation(),
                    activityInbox: () => client.activityInbox(),
                    botConversationEnsure: (botId) => client.botConversationEnsure(botId),
                    genUiForms: () => client.genUiForms(),
                    automatonGenUiForms: () => client.automatonGenUiForms(),
                    surfaces: client.surfaces(),
                    viewers: client.viewers(),
                    search: client.search(),
                    clock,
                };
                // Account usage is followed for the connection's lifetime, so a
                // conversation opens with it already held: its model picker and a
                // failure card's switch name the right account on the first frame.
                const providerUsage = session.providerUsage;
                if (providerUsage) accountKeepWarm.push(providerUsage.subscribe(() => undefined));
                // Whether the person is at this window is said from here on, so
                // Happy Cloud knows it on Home and Settings too, with no chat open.
                session.viewers.presenceFollow();
                client.deviceLocationFollow();
                debugEntry({
                    level: "info",
                    message: "Happy Agent product stores materialized",
                    source: "sync",
                });
                catalogFailure = undefined;
                catalogStarting = false;
                input.deps.changed();
                for (const resolve of sessionWaiters.splice(0)) resolve();
                // The directory now owns the live workspace subscription.
                workspaceKeepWarm?.();
                workspaceKeepWarm = undefined;
            },
            (error: unknown) => {
                modelsLoading = false;
                if (disposed) return;
                // A daemon that is still starting is the ordinary first seconds
                // of a cold machine, not a fault: it is reported as the wait it
                // is, at the level a wait belongs, and the same retry brings the
                // catalog in as soon as the daemon will answer for it.
                const starting = daemonStarting(error);
                debugEntry({
                    detail: error instanceof Error ? (error.stack ?? error.message) : String(error),
                    level: starting ? "info" : "error",
                    message: starting
                        ? `Happy Agent is still starting; asking again in ${RETRY_MS} ms`
                        : `Model catalog failed; retrying in ${RETRY_MS} ms`,
                    source: "catalog",
                });
                catalogStarting = starting;
                catalogFailure = starting
                    ? undefined
                    : error instanceof Error && error.message
                      ? error.message
                      : t().desktop.connection.catalogFailed;
                if (!starting) input.deps.unavailable?.(error);
                input.deps.changed();
                // A Happy Cloud server refusing for its state (a waitlist, a
                // ban) is not asked every second: the directory asks it
                // whether it lets its member in, and opens this afresh then.
                if (serverAccessRefusalOf(error)) return;
                retry = setTimeout(modelsLoad, RETRY_MS);
            },
        );
    };
    accountKeepWarm.push(
        onboarding.subscribe(() => {
            if (!retry) modelsLoad();
            if (!session) input.deps.changed();
        }),
        ...(profileStore ? [profileStore.subscribe(() => undefined)] : []),
    );

    // A phone signing in moves the onboarding on and tells no other device, so
    // a Happy Cloud server's gates are read again when the window comes back.
    // Coming back from Stripe in the system browser asks the server to read
    // Stripe again, once Payments has been shown.
    const onboardingFocusRead = (): void => {
        onboarding.onboardingRead();
        const payments = disposed ? undefined : client.payments();
        if (payments?.get().available) payments.paymentsSync();
    };
    if (cloudRequest) window.addEventListener("focus", onboardingFocusRead);

    return {
        setup,
        get: () => session,
        configuration: agentConnection,
        sync: agentConnection.sync,
        failure: () =>
            compatibilityFailure ??
            (session ? undefined : (catalogFailure ?? onboarding.get().error)),
        starting: () => !session && catalogStarting,
        dispose() {
            if (disposed) return;
            debugEntry({
                level: "info",
                message: "Disposing local Happy Agent connection",
                source: "connection",
            });
            disposed = true;
            if (retry) clearTimeout(retry);
            workspaceKeepWarm?.();
            workspace?.[Symbol.dispose]();
            besideWorkspace?.[Symbol.dispose]();
            if (session) {
                session.connection[Symbol.dispose]();
                session = undefined;
                sessionConnection = undefined;
            }
            for (const unsubscribe of accountKeepWarm) unsubscribe();
            window.removeEventListener("focus", onboardingFocusRead);
            onboardingChatLand();
            onboarding[Symbol.dispose]();
            client[Symbol.dispose]();
            mobileConnector[Symbol.dispose]();
            clock[Symbol.dispose]();
            mutationListeners.clear();
            cloudUnwatch?.();
            environmentUnwatch();
            agentConnection.close();
        },
    };
}
