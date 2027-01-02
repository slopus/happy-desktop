import {
    happyAgentShareChats,
    happyAgentSharesStoreCreate,
    type HappyAgentSharesStore,
} from "./happyAgentSharesStore.js";
import {
    happyAgentPeopleShareStoreCreate,
    type HappyAgentPeopleShareStore,
} from "./happyAgentPeopleShareStore.js";
import {
    happyAgentPictureCropStoreCreate,
    type HappyAgentPictureCropStore,
} from "./happyAgentPictureCropStore.js";
import {
    happyAgentEntityAvatarsStoreCreate,
    type HappyAgentEntityAvatarsStore,
} from "./happyAgentEntityAvatarsStore.js";
import { UserError } from "../types.js";
import {
    happyAgentTaskContentConfigRead,
    taskContentKindsRead,
} from "../taskContent/taskContentRead.js";
import type { HappyAgentProviderCredentialsApi } from "./happyAgentProviderCredentials.js";
import type {
    TerminalColorScheme,
    TerminalDriverCreate,
} from "../modules/terminal/terminalState.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import {
    teamProjectsCreate,
    type HappyAgentTeamProjects,
} from "../teamProjects/teamProjectStore.js";
import { happyExternalLinkFormat } from "../happyLinks/happyInstanceLink.js";
import { happyCloudWebLinkFormat, happyCloudWebOrigin } from "../happyLinks/happyCloudWebLink.js";
import { happyShareLinkFormat } from "../happyLinks/happyShareLink.js";
import {
    agentContextFilePathValid,
    type AgentFileQuery,
    type AgentFileTreeQuery,
    type DaemonConfig,
    HappyAgentApiError,
    type HappyAgentClient,
    type UserDeviceKind,
} from "happy-desktop-client";
import { happyAgentProjectAddError } from "./happyAgentProjectRegistration.js";
import {
    happyAgentFileLinkWorkspaceResolve,
    type HappyAgentFileLinkTarget,
} from "./happyAgentFileLink.js";
import { happyAgentForwardedAgent, happyAgentRepliedAgent } from "./happyAgentForwardedAgent.js";
import {
    happyAgentAgentIdentitySourceCreate,
    type HappyAgentAgentIdentitySource,
} from "./happyAgentAgentIdentities.js";
import {
    happyAgentAgentTitlesStoreCreate,
    type HappyAgentAgentTitlesStore,
} from "./happyAgentAgentTitlesStore.js";
import type { MutationRejectedDelta, TaskLost } from "../happyAgentConnection/index.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import type {
    HappyAgentConnection,
    HappyAgentTeammate,
    HappyAgentTeamRoster,
    SidebarReadAheadRows,
} from "../happyAgentConnection/index.js";
import {
    happyAgentTerminalOpen,
    type HappyAgentTerminalHandle,
} from "./happyAgentTerminalStore.js";
import {
    happyAgentChatStoreCreate,
    type HappyAgentChatDeps,
    type HappyAgentChatOutput,
    type HappyAgentChatStore,
    type HappyAgentChatTranscriptConnect,
    type HappyAgentTranscriptDisplaySource,
} from "./happyAgentChatStore.js";
import {
    happyAgentChannelMentionPlaces,
    type HappyAgentMentionSources,
} from "./happyAgentMentionPlaces.js";
import {
    happyAgentSessionListStoreCreate,
    type HappyAgentSessionCatalogSource,
    type HappyAgentSessionListOutput,
    type HappyAgentSessionListStore,
} from "./happyAgentSessionListStore.js";
import type { HappyAgentHostServices } from "./happyAgentHostServices.js";
import {
    happyAgentAttachmentPlacementCreate,
    type HappyAgentAttachmentPlacement,
} from "./happyAgentAttachmentPlacement.js";
import {
    happyAgentChangedFileProject,
    happyAgentModelCatalogProject,
    happyAgentTextDecodeBase64,
    happyAgentTextEncodeBase64,
} from "./happyAgentProject.js";
import type {
    HappyAgentChangedFileDocument,
    HappyAgentFileSearchResult,
    HappyAgentGitChangedFile,
    HappyAgentGroupId,
    HappyAgentOpenInTarget,
    HappyAgentOpenInTargets,
    HappyAgentWorkspaceFileBytes,
    HappyAgentWorkspaceFileDocument,
    HappyAgentWorkspaceFileTreeRead,
    HappyAgentModelCatalog,
    HappyAgentProjectId,
    HappyAgentSessionId,
} from "./happyAgentTypes.js";
import { happyAgentModelStoreCreate, type HappyAgentModelStore } from "./happyAgentModelStore.js";
import type { HappyAgentModelPreferencePersistence } from "./happyAgentModelStore.js";
import {
    happyAgentTaskSettingsStoreCreate,
    type HappyAgentTaskSettingsStore,
} from "./happyAgentTaskSettingsStore.js";
import {
    happyMessagePinsStoreCreate,
    type HappyMessagePinsConversation,
    type HappyMessagePinsStore,
} from "../pins/messagePinsStore.js";
import { happyInboxStoreCreate, type HappyInboxStore } from "../inbox/inboxStore.js";
import {
    happyReceiptsStoreCreate,
    type HappyReceiptsConversation,
    type HappyReceiptsStore,
} from "../receipts/receiptsStore.js";
import {
    happyTypingStoreCreate,
    type HappyTypingConversation,
    type HappyTypingStore,
} from "../typing/typingStore.js";
import { happyOwnStatusStoreCreate, type HappyOwnStatusStore } from "../presence/ownStatusStore.js";
import {
    happyDeviceLocationStoreCreate,
    type HappyDeviceLocationHost,
    type HappyDeviceLocationStore,
} from "../location/deviceLocationStore.js";
import {
    happyLocationSharingStoreCreate,
    type HappyLocationSharingStore,
} from "../location/locationSharingStore.js";
import {
    happyUserPresenceStoreCreate,
    type HappyUserPresenceStore,
} from "../presence/userPresenceStore.js";
import {
    happyAgentSidebarSettingsStoreCreate,
    type HappyAgentSidebarSettingsStore,
} from "./happyAgentSidebarSettingsStore.js";
import {
    happyAgentSidebarLayoutStoreCreate,
    type HappyAgentSidebarLayoutStore,
} from "./happyAgentSidebarLayoutStore.js";
import { happyAgentCloudTeamUsageAllowed } from "./happyAgentCloudTeamUsage.js";
import {
    happyAgentSurfaceSettingsStoreCreate,
    type HappyAgentSurfaceSettingsStore,
} from "./happyAgentSurfaceSettingsStore.js";
import {
    happyAgentWorkspaceMemoryStoreCreate,
    type HappyAgentWorkspaceMemoryPersistence,
    type HappyAgentWorkspaceMemoryStore,
} from "./happyAgentWorkspaceMemory.js";
import {
    happyAgentInboxStoreCreate,
    type HappyAgentInboxSource,
    type HappyAgentInboxStore,
} from "./happyAgentInboxStore.js";
import {
    happyAgentInstructionsStoreCreate,
    happyAgentPolicyAccessRead,
    type HappyAgentInstructionsStore,
} from "./happyAgentInstructionsStore.js";
import {
    happyAgentSecurityPolicyStoreCreate,
    type HappyAgentSecurityPolicyStore,
} from "./happyAgentSecurityPolicyStore.js";
import {
    happyAgentSecretsStoreCreate,
    type HappyAgentSecretsStore,
} from "./happyAgentSecretsStore.js";
import {
    happyAgentClusterSecretsStoreCreate,
    type HappyAgentClusterSecretsStore,
} from "./happyAgentClusterSecretsStore.js";
import {
    happyAgentGlobalSkillsStoreCreate,
    type HappyAgentGlobalSkillsStore,
} from "./happyAgentGlobalSkillsStore.js";
import {
    happyAgentSkillsStoreCreate,
    type HappyAgentSkillsStore,
} from "./happyAgentSkillsStore.js";
import {
    happyAgentProviderUsageStoreCreate,
    type HappyAgentProviderUsageSource,
    type HappyAgentProviderUsageStore,
} from "./happyAgentProviderUsageStore.js";
import {
    happyAgentProfileStoreCreate,
    type HappyAgentProfileActions,
    type HappyAgentProfileSource,
    type HappyAgentProfileStore,
} from "./happyAgentProfileStore.js";
import type { HappyAgentProfilePhotoCodec } from "./happyAgentProfilePhoto.js";
import {
    happyAgentProvidersStoreCreate,
    type HappyAgentProvidersStore,
} from "./happyAgentProvidersStore.js";
import type { HappyAgentProviderSignInApi } from "./happyAgentProviderSignIn.js";
import {
    happyAgentProviderSignInStoreCreate,
    type HappyAgentProviderSignInStore,
} from "./happyAgentProviderSignInStore.js";
import {
    happyAgentThisComputerCreate,
    type HappyAgentThisComputerHost,
    type HappyAgentThisComputerOwner,
    type HappyAgentThisComputerStore,
} from "./happyAgentThisComputer.js";
import {
    happyAgentCloudProvidersStoreCreate,
    type HappyAgentCloudProvidersStore,
} from "./happyAgentCloudProvidersStore.js";
import type {
    HappyAgentCloudProvidersApi,
    HappyAgentCloudSignInListener,
} from "./happyAgentCloudProviders.js";
import { happyAgentCloudUsageApiCreate } from "./happyAgentCloudUsage.js";
import {
    happyAgentCloudUsageStoreCreate,
    type HappyAgentCloudUsageStore,
} from "./happyAgentCloudUsageStore.js";
import {
    happyAgentPoliciesStoreCreate,
    type HappyAgentPoliciesStore,
} from "./happyAgentPoliciesStore.js";
import {
    happyAgentRepositoriesStoreCreate,
    type HappyAgentRepositoriesStore,
} from "./happyAgentRepositoriesStore.js";
import {
    happyAgentPaymentsStoreCreate,
    type HappyAgentPaymentsStore,
} from "./happyAgentPaymentsStore.js";
import {
    happyAgentOnboardingSettingsStoreCreate,
    type HappyAgentOnboardingSettingsStore,
} from "./happyAgentOnboardingSettingsStore.js";
import {
    happyAgentHomeCardsStoreCreate,
    type HappyAgentHomeCardsStore,
} from "./happyAgentHomeCardsStore.js";
import {
    happyAgentGenUiClusterActionsCreate,
    happyAgentGenUiDaemonActionsCreate,
    type HappyAgentGenUiActions,
} from "./happyAgentGenUiActions.js";
import {
    happyAgentGenUiActionResultsStoreCreate,
    type HappyAgentGenUiActionResultsStore,
} from "./happyAgentGenUiActionResultsStore.js";
import {
    happyAgentGenUiFormsStoreCreate,
    type HappyAgentGenUiFormsStore,
} from "./happyAgentGenUiFormsStore.js";
import {
    happyAgentFormRequestsStoreCreate,
    happyAgentFormsHttpSource,
    type HappyAgentFormRequestsStore,
    type HappyAgentFormsDevice,
} from "./happyAgentFormRequestsStore.js";
import { happyAgentFormRequestsFixtureSource } from "./happyAgentFormRequestsFixtures.js";
import { happyAgentDaemonPluginsStoreCreate } from "./happyAgentDaemonPluginsStore.js";
import {
    happyAgentPluginsStoreCreate,
    type HappyAgentPluginsStore,
} from "./happyAgentPluginsStore.js";
import {
    happyAgentComputeStoreCreate,
    type HappyAgentComputeStore,
} from "./happyAgentComputeStore.js";
import {
    happyAgentTunnelsStoreCreate,
    type HappyAgentTunnelsStore,
} from "./happyAgentTunnelsStore.js";
import { happyAgentQuestsStoreCreate, type HappyAgentQuestsStore } from "../quests/questsStore.js";
import {
    happyAgentQuestMissionsCreate,
    type HappyAgentQuestMissions,
} from "../quests/questMissions.js";
import { questRequestCreate } from "../quests/questRequest.js";
import type { QuestFoldsPersistence } from "../quests/questTreeStore.js";
import {
    happyAgentResourceNamesStoreCreate,
    type HappyAgentResourceNamesStore,
} from "./happyAgentResourceNamesStore.js";
import { happyAgentLinksStoreCreate, type HappyAgentLinksStore } from "../links/linksStore.js";
import {
    happyAgentSandboxesStoreCreate,
    type HappyAgentSandboxesStore,
} from "./happyAgentSandboxesStore.js";
import {
    happyCloudDevicesStoreCreate,
    type HappyCloudDevicesStore,
} from "./happyCloudDevicesStore.js";
import { happyAgentComputerMonitorStoreCreate } from "./happyAgentComputerMonitorStore.js";
import type { HappyAgentSystemMonitorStore } from "../surfaces/surfaceSystemMonitorStore.js";
import {
    featureAvailabilityStoreCreate,
    type FeatureAvailabilityStore,
    type FeatureAvailabilityWriter,
} from "../features/featureAvailabilityStore.js";
import { happyCloudTeamsStoreCreate, type HappyCloudTeamsStore } from "./happyCloudTeamsStore.js";
import {
    happyAgentSpacesCreate,
    type HappyAgentSpaces,
    type SpaceTransport,
} from "../spaces/spaces.js";
import { happyAgentHandbookStoreCreate } from "../handbook/handbookStore.js";
import type { HappyAgentHandbookStore } from "../handbook/handbookTypes.js";
import { pipelinesStoreCreate, type PipelinesStore } from "../pipelines/pipelinesStore.js";
import { pipelineStoreCreate, type PipelineStore } from "../pipelines/pipelineStore.js";
import { pipelineRunStoreCreate, type PipelineRunStore } from "../pipelines/pipelineRunStore.js";
import { pipelineRunCacheCreate, type PipelineRunCache } from "../pipelines/pipelineRunCache.js";
import { pipelineRunEnded } from "../pipelines/pipelineTypes.js";
import {
    pipelineNodeLogStoreCreate,
    type PipelineNodeLogStore,
} from "../pipelines/pipelineNodeLogStore.js";
import {
    linkPreviewsStoreCreate,
    type LinkPreviewsStore,
} from "../linkPreviews/linkPreviewsStore.js";
import {
    happyAgentDailyUsageStoreCreate,
    type HappyAgentDailyUsageStore,
} from "./happyAgentDailyUsageStore.js";
import {
    happyAgentMemberActivityStoreCreate,
    type HappyAgentMemberActivityStore,
} from "./happyAgentMemberActivity.js";
import {
    happyAgentMembersStoreCreate,
    type HappyAgentMembersStore,
} from "./happyAgentMembersStore.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import {
    happyMessagingChannelStoreCreate,
    type HappyMessagingChannelStore,
} from "../messaging/messagingChannelStore.js";
import {
    happyMessagingSideStoreCreate,
    type HappyMessagingSideStore,
} from "../messaging/messagingSideStore.js";
import {
    happyMessagingStoreCreate,
    type HappyMessagingStore,
    type HappyMessagingStoreWriter,
} from "../messaging/messagingStore.js";
import type { HappyMessagingChannelId } from "../messaging/messagingTypes.js";
import {
    happyAgentUserProfileStoreCreate,
    type HappyAgentUserProfileStore,
} from "./happyAgentUserProfileStore.js";
import {
    happyAgentCheckoutsStoreCreate,
    type HappyAgentCheckoutsStore,
} from "./happyAgentCheckoutsStore.js";
import { happyAgentTaskCheckoutsStoreCreate } from "./happyAgentTaskCheckoutsStore.js";
import {
    happyAgentCloudChatAccountStoreCreate,
    type HappyAgentCloudChatAccountStore,
} from "./happyAgentCloudChatAccount.js";
import {
    happyAgentTaskRepositoriesStoreCreate,
    type HappyAgentTaskRepositoriesStore,
} from "./happyAgentTaskRepositoriesStore.js";
import {
    happyAgentVoiceSettingsStoreCreate,
    type HappyAgentVoiceSettingsStore,
} from "./happyAgentVoiceSettingsStore.js";
import {
    happyAgentIntegrationStoreCreate,
    type HappyAgentIntegrationStore,
} from "./happyAgentIntegrationStore.js";
import {
    happyAgentMobileConnectorStoreCreate,
    type HappyAgentMobileConnectorStore,
} from "./happyAgentMobileConnectorStore.js";
import {
    happyAgentCloudStoreCreate,
    type HappyAgentCloudHost,
    type HappyAgentCloudStore,
} from "./happyAgentCloudStore.js";
import { happyAgentTeamsStoreCreate, type HappyAgentTeamsStore } from "./happyAgentTeamsStore.js";
import { happyAgentArtifactMemoryAccessClientCreate } from "../artifacts/artifactMemoryAccess.js";
import { happyAgentArtifactsCreate, type HappyAgentArtifacts } from "../artifacts/artifacts.js";
import { happyAgentFeedCreate, type HappyAgentFeed } from "../feed/feed.js";
import { happyAgentActivitiesCreate } from "../activities/activities.js";
import type { HappyAgentActivities } from "../activities/activityTypes.js";
import {
    happyAgentStickersCreate,
    type HappyAgentStickers,
    type HappyAgentStickersAvailablePersistence,
} from "../stickers/stickers.js";
import { happyAgentWidgetsCreate } from "../widgets/widgets.js";
import type {
    HappyAgentWidgetCore,
    HappyAgentWidgetFilePersistence,
    HappyAgentWidgetPageStylePersistence,
    HappyAgentWidgetPreamblePersistence,
    HappyAgentWidgets,
} from "../widgets/widgetTypes.js";
import { happyAgentMemoryCreate } from "../memory/memoryStores.js";
import type { HappyAgentMemory } from "../memory/memoryTypes.js";
import { happyAgentPreviewsCreate } from "../previews/previews.js";
import type { HappyAgentPreviews } from "../previews/previewTypes.js";
import { happyAgentAutomataCreate } from "../automata/automata.js";
import { happyAgentAgentSettingsStoreCreate } from "../agentSettings/agentSettingsStore.js";
import { happyAgentAgentSettingsSubjectsCreate } from "../agentSettings/agentSettingsSubjects.js";
import type { HappyAgentAgentSettingsStore } from "../agentSettings/agentSettingsTypes.js";
import { conversationReadsStoreCreate } from "../conversationReads/conversationReadsStore.js";
import type { HappyAgentConversationReadsStore } from "../conversationReads/conversationReadTypes.js";
import type { HappyAgentAutomata } from "../automata/automatonTypes.js";
import {
    happyAgentTaskContentsCreate,
    type HappyAgentTaskContents,
    type HappyAgentTaskContentsWriter,
} from "../taskContent/taskContents.js";
import {
    taskArtifactAccessCreate,
    taskArtifactsGone,
    type TaskArtifactAccess,
} from "../taskContent/taskArtifactAccess.js";
import { happyAgentSurfaceChatGroupsCreate } from "../surfaces/surfaceChatGroups.js";
import { happyAgentVaultUrlShared } from "../vaults/vaultLink.js";
import { happyAgentSurfacesCreate, type HappyAgentSurfaces } from "../surfaces/surfaces.js";
import {
    happyAgentViewersCreate,
    type HappyAgentViewers,
    type HappyAgentViewersActivity,
} from "../viewers/viewersStore.js";
import {
    happyAgentSearchStoreCreate,
    type HappyAgentSearchStore,
} from "../commandPalette/searchStore.js";
import {
    happyAgentDeviceBridgesStoreCreate,
    type HappyAgentDeviceBridgesStore,
} from "./happyAgentDeviceBridgesStore.js";
import {
    happyAgentDeviceBridgeSupportStoreCreate,
    type HappyAgentDeviceBridgeSupportStore,
} from "./happyAgentDeviceBridgeSupportStore.js";
import {
    happyAgentToolMediaDocumentStoreCreate,
    type HappyAgentToolMediaDocumentStore,
} from "./happyAgentToolMediaDocumentStore.js";
import { t } from "happy-desktop-i18n";

/** A disposable view lease on one retained session chat store. */
export interface HappyAgentChatHandle {
    readonly store: HappyAgentChatStore;
    [Symbol.dispose](): void;
}

/** One daemon hint that says which workspace files must be read again. */
export interface HappyAgentWorkspaceFilesChanged {
    readonly groupId: HappyAgentGroupId;
    /** Relative paths, or `null` when every materialized path may have changed. */
    readonly paths: readonly string[] | null;
}

export interface HappyAgentWorkspaceClient {
    /** A Happy Cloud server: no projects, workspaces, terminals or device bridges. */
    readonly happyCloud?: true;
    /** On Happy Cloud, tells of each task the reader lost before it leaves the lists, as `TaskAccess` does. */
    taskAccessSubscribe?(listener: (lost: TaskLost | null) => void): () => void;
    /** One model/capability/default/last-used authority for this daemon connection. */
    readonly models: HappyAgentModelStore;
    /**
     * What this Happy Agent remembers between runs: each group's tabs and which sessions
     * have unseen finished work. Shared by the list and the workspace so both
     * read and write the one document the host persists.
     */
    readonly memory: HappyAgentWorkspaceMemoryStore;
    /** Loads the model catalog once, then answers with the current one `models` follows. */
    catalogRead(): Promise<HappyAgentModelCatalog>;
    /** The single session-list store; materialized on first access. */
    sessionList(): HappyAgentSessionListStore;
    /**
     * The single inbox store for this Happy Agent: every question its agents are waiting
     * on. Materialized on first access and shared, because the sidebar's pending
     * count and the open inbox are the same queue seen twice. Unavailable when the
     * host supplied no question feed, so a surface can say so instead of showing
     * an inbox that is empty for the wrong reason.
     */
    inbox(): HappyAgentInboxStore | undefined;
    /**
     * The single provider-usage store for this Happy Agent: how much of each account's
     * plan its agents have spent. Materialized on first access and shared, so a
     * second surface reading the same accounts costs no extra daemon reads.
     * Unavailable when the host supplied no usage feed, so a surface can say the
     * machine does not report usage rather than showing an account list that is
     * empty for the wrong reason.
     */
    providerUsage(): HappyAgentProviderUsageStore | undefined;
    /** The installation-wide Happy Mobile connection, materialized on first access. */
    happyIntegration(): HappyAgentIntegrationStore;
    /** Phones paired directly with this Happy Agent, and the pairing that adds one. */
    mobileConnector(): HappyAgentMobileConnectorStore;
    /** The installation-wide WorkOS account, materialized on first access. */
    cloud(): HappyAgentCloudStore;
    /** WorkOS organizations shown as teams, on agents that support the organization API. */
    teams(): HappyAgentTeamsStore;
    /** The one host-owned identity work is authored as. */
    profile(): HappyAgentProfileStore | undefined;
    /**
     * Which model providers this Happy Agent will use, as the Inference settings
     * category reads and changes them. Materialized on first access and shared;
     * every configuration the daemon confirms through it also replaces the
     * catalog `models` holds, so a provider switched off stops being offered.
     */
    providers(): HappyAgentProvidersStore;
    /**
     * Settings › Inference's account sign-ins: signing a Codex, Claude, or
     * Grok account in to a credential only this installation uses.
     * Materialized on first access and shared; undefined where the daemon's
     * health does not report provider sign-in.
     */
    providerSignIn(): HappyAgentProviderSignInStore | undefined;
    /**
     * This computer as one of the reader's own on the server, through the
     * desktop shell's runner, and the AI sign-ins the server found on it.
     * Only a Happy Cloud server reached from a desktop shell that runs one
     * has it; elsewhere this is undefined.
     */
    thisComputer(): HappyAgentThisComputerStore | undefined;
    /**
     * Settings › AI providers on Happy Cloud: what conversations run on, and
     * adding keys and sign-ins to it. Undefined anywhere but Happy Cloud.
     */
    cloudProviders(): HappyAgentCloudProvidersStore | undefined;
    /**
     * How much of the accounts behind each Happy Cloud provider is used, for
     * `cloudProviders` and the model picker. Undefined anywhere but Happy Cloud.
     */
    cloudUsage(): HappyAgentCloudUsageStore | undefined;
    /** Settings › Repositories on Happy Cloud; undefined anywhere else. */
    repositories(): HappyAgentRepositoriesStore | undefined;
    /** Settings › Administration on Happy Cloud; undefined anywhere else. */
    onboardingSettings(): HappyAgentOnboardingSettingsStore | undefined;
    /**
     * The suggestions the home screen offers every member, on a Happy Cloud
     * server whose health says it keeps them; undefined anywhere else.
     */
    homeCards(): HappyAgentHomeCardsStore | undefined;
    /**
     * Settings › Billing on Happy Cloud; undefined anywhere else, and while
     * the server offers neither Stripe payments nor Happy credit subscriptions.
     */
    payments(): HappyAgentPaymentsStore | undefined;
    /**
     * The plugins this connection's server offers and what it installed: a
     * Happy Cloud team's installations, or this Happy Agent's own. Undefined
     * while the server's health does not say it serves plugins.
     */
    plugins(): HappyAgentPluginsStore | undefined;
    /**
     * Whether the server's health says it makes draft tasks: private,
     * unstarted tasks that a new thread is, until its first message.
     */
    taskDraftsSupported(): boolean;
    /**
     * Whether the server's health says tasks may be private: read by their
     * owner alone, kept out of memory, and deletable or timed to delete.
     */
    privateTasksSupported(): boolean;
    /**
     * Whether the server's health says it reads the messages around one
     * message, which taking the reader to a message and links to one need.
     */
    messageWindowSupported(): boolean;
    /** Whether messages take emoji reactions on this server (`capabilities.reactions`). */
    reactionsSupported(): boolean;
    /** Whether people may answer a message in a channel (`capabilities.channelReplies`). */
    channelRepliesSupported(): boolean;
    /** Whether a channel's message can be forwarded (`capabilities.channelForwards`). */
    channelForwardsSupported(): boolean;
    /** Whether a message of an agent's conversation can be forwarded (`capabilities.agentMessageForwards`). */
    agentMessageForwardsSupported(): boolean;
    /** Whether a message of an agent's conversation can be answered (`capabilities.agentReplies`). */
    agentRepliesSupported(): boolean;
    /**
     * What this connection's server does for Gen UI actions it runs itself,
     * such as secret forms. Undefined while its health does not say it serves them.
     */
    genUiActions(): HappyAgentGenUiActions | undefined;
    /** Submits Gen UI plugin and secret results; undefined but on Happy Cloud with `artifactActionResults`. */
    genUiActionResults(): HappyAgentGenUiActionResultsStore | undefined;
    /** Gen UI forms' local answers and their submission; undefined but on Happy Cloud with `forms`. */
    genUiForms(): HappyAgentGenUiFormsStore | undefined;
    /**
     * The same forms store for an automaton's chat, whose root agent asks
     * through forms on any Happy Cloud server, `forms` or not; undefined anywhere else.
     */
    automatonGenUiForms(): HappyAgentGenUiFormsStore | undefined;
    /**
     * GenUI Forms: every chat's pending asks and their summaries. Served by the
     * server once its health says `genuiForms`; with `preview` on a server that
     * does not, preview data in the same shapes. Undefined otherwise.
     */
    formRequests(preview: boolean): HappyAgentFormRequestsStore | undefined;
    /** Settings › Compute on Happy Cloud: its machines and join requests; undefined anywhere else. */
    compute(): HappyAgentComputeStore | undefined;
    /** Settings › Tunnels on Happy Cloud: its tunnels and their routes; undefined anywhere else. */
    tunnels(): HappyAgentTunnelsStore | undefined;
    /** Settings › Sandboxes on Happy Cloud: its rented computers, tiers and idle limit; undefined anywhere else. */
    sandboxes(): HappyAgentSandboxesStore | undefined;
    /** Settings › Devices on Happy Cloud: the devices signed in to the account; undefined anywhere else. */
    cloudDevices(): HappyCloudDevicesStore | undefined;
    /**
     * One Happy Cloud computer's live system monitor, as Settings › Compute
     * opens it; materialized per computer and kept. Undefined anywhere else.
     */
    computerMonitor(computerId: string): HappyAgentSystemMonitorStore | undefined;
    /** Settings › Teams on Happy Cloud: the server's teams of people; undefined anywhere else. */
    cloudTeams(): HappyCloudTeamsStore | undefined;
    /**
     * Which features are available to the person, by the feature plugins their
     * account has installed, on Happy Cloud; undefined anywhere else, where
     * every feature is available.
     */
    featureAvailability(): FeatureAvailabilityStore | undefined;
    /**
     * The team's pipelines on Happy Cloud. Undefined anywhere else, and while
     * the server's health does not say it serves pipelines. A pipeline route
     * refused because the person's account has not installed Pipelines makes
     * them unavailable in `featureAvailability()`.
     */
    pipelines(): PipelinesStore | undefined;
    /** One pipeline's page; materialized per pipeline and kept. Undefined where `pipelines()` is. */
    pipeline(pipelineId: string): PipelineStore | undefined;
    /**
     * One run of any pipeline, live; the runs used last are kept, so one read
     * before opens at once. Undefined where `pipelines()` is.
     */
    pipelineRun(runId: string): PipelineRunStore | undefined;
    /** Reads one run ahead of a likely open, such as a pointer resting on its row. */
    pipelineRunPreload(runId: string): void;
    /** One node's log in one run, live; materialized per node run and kept. Undefined where `pipelines()` is. */
    pipelineNodeLog(runId: string, nodeId: string): PipelineNodeLogStore | undefined;
    /**
     * The team's handbook; undefined on a server whose health does not say
     * `capabilities.handbook`, which keeps its global instructions instead.
     */
    handbook(): HappyAgentHandbookStore | undefined;
    /** The catalog and viewer on a server advertising Spaces. */
    spaces(): HappyAgentSpaces | undefined;
    /**
     * The quests agents made on a Happy Cloud server, and whether its
     * `quests` feature flag is on; undefined anywhere else. Unrelated to
     * a Happy Agent daemon's projects, its folders and repositories.
     */
    quests(): HappyAgentQuestsStore | undefined;
    /**
     * Quests with their missions, tasks, feeds and boards; undefined on a
     * server whose health does not say `capabilities.questMissions`, where a
     * quest is its name, its picture and its chat alone.
     */
    questMissions(): HappyAgentQuestMissions | undefined;
    /** Whether links are drawn here, and how one opens. Undefined on a Happy Agent daemon. */
    links(): HappyAgentLinksStore | undefined;
    /**
     * The current names of the server's computers and repositories, for the
     * links messages carry to them; undefined anywhere but Happy Cloud.
     */
    resourceNames(): HappyAgentResourceNamesStore | undefined;
    /**
     * The documents and todo lists that tasks of a Happy Cloud server hold,
     * and whether it shows them; undefined anywhere else.
     */
    taskContents(): HappyAgentTaskContents | undefined;
    /**
     * A Happy Cloud server's projects, each several people's work through a
     * main agent of their own; undefined anywhere else.
     */
    teamProjects(): HappyAgentTeamProjects | undefined;
    /** What the workspace store tells it as it makes tasks. */
    taskContentsWriter(): HappyAgentTaskContentsWriter | undefined;
    /**
     * Previews of the links in people's messages, one cache for every
     * transcript on this server; undefined anywhere but Happy Cloud.
     */
    linkPreviews(): LinkPreviewsStore | undefined;
    /** Settings › Usage's year of daily token totals; undefined where it cannot be read. */
    dailyUsage(): HappyAgentDailyUsageStore | undefined;
    /**
     * Settings › Usage's per-person activity on a Happy Cloud server; undefined
     * anywhere else, and while the server's health does not say `memberActivity`.
     */
    memberActivity(): HappyAgentMemberActivityStore | undefined;
    /**
     * Settings › Members: who is on a Happy Cloud server, their teams and
     * invites. Undefined anywhere but a Happy Cloud server.
     */
    members(): HappyAgentMembersStore | undefined;
    /**
     * Happy Messaging: the reader's channels and direct messages on a Happy
     * Cloud server, for the sidebar. Undefined anywhere but Happy Cloud.
     */
    messaging(): HappyMessagingStore | undefined;
    /**
     * One channel or direct message, materialized per channel on first access
     * and kept; undefined anywhere but Happy Cloud.
     */
    messagingChannel(channelId: HappyMessagingChannelId): HappyMessagingChannelStore | undefined;
    /**
     * One channel's side pane: Activity, and what the reader opened from the
     * channel beside it. Materialized per channel on first access and kept;
     * undefined anywhere but Happy Cloud.
     */
    messagingSide(channelId: HappyMessagingChannelId): HappyMessagingSideStore | undefined;
    /**
     * The side pane of a page with no conversation of its own, such as the
     * one a task is made on: what the reader opened there, beside it.
     * Materialized per page on first access and kept.
     */
    pageSide(page: string): HappyMessagingSideStore;
    /**
     * One member's profile on Happy Cloud: who they are, what they used, and
     * their latest tasks. Materialized per member on first access and kept;
     * undefined anywhere but Happy Cloud.
     */
    userProfile(userId: string): HappyAgentUserProfileStore | undefined;
    /**
     * The repositories one cloud agent has checked out, with what each changed.
     * Materialized per agent on first access and kept; undefined anywhere but
     * Happy Cloud.
     */
    checkouts(agentId: string): HappyAgentCheckoutsStore | undefined;
    /**
     * The account one cloud chat runs on, and the one it was asked to move to.
     * Materialized per agent on first access and kept; undefined anywhere but
     * Happy Cloud.
     */
    cloudChatAccount(agentId: string): HappyAgentCloudChatAccountStore | undefined;
    /**
     * Every checkout one task works in, its subtasks' included: the task's
     * agent first, then each subtask's. The same store for as long as the same
     * agents are asked for; undefined anywhere but Happy Cloud.
     */
    taskCheckouts(agentIds: readonly string[]): HappyAgentCheckoutsStore | undefined;
    /**
     * The repositories of every task the reader has joined, which their
     * sidebar rows wear as photos. Materialized on first access and shared;
     * undefined anywhere but Happy Cloud.
     */
    taskRepositories(): HappyAgentTaskRepositoriesStore | undefined;
    /**
     * The voice controller and prompt this machine's calls start with, as the
     * Voice settings read and change them. Materialized on first access and
     * shared, so every settings window edits the same prompt draft.
     */
    voiceSettings(): HappyAgentVoiceSettingsStore;
    /** The authenticated person's task autojoin preference, materialized on first access. */
    taskSettings(): HappyAgentTaskSettingsStore;
    /** The reader's sidebar preferences kept with their account, such as hiding subtasks. */
    sidebarSettings(): HappyAgentSidebarSettingsStore;
    /**
     * The person's new sidebar on this server, laid out and ordered by it;
     * undefined without `capabilities.sidebarLayout`.
     */
    sidebarLayout(): HappyAgentSidebarLayoutStore | undefined;
    /**
     * Whether this server draws the new sidebar (`sidebarLayout()`); undefined
     * until its health has been heard, when neither sidebar is known to be right.
     */
    sidebarLayoutOffered(): boolean | undefined;
    /**
     * The Share sheet: copying the link to anything, or sending it to people
     * on the server; a Space or an automaton is also shared into their
     * recents where the server has `capabilities.shares`.
     */
    shares(): HappyAgentSharesStore;
    /**
     * Sharing a folder of the sidebar or a private document with people;
     * undefined on a server without people.
     */
    peopleShare(): HappyAgentPeopleShareStore | undefined;
    /**
     * Changing the icon of a task, a Happy Space, a channel, or an artifact;
     * undefined without `capabilities.entityAvatars`.
     */
    entityAvatars(): HappyAgentEntityAvatarsStore | undefined;
    /**
     * The one dialog that edits a task, a bot or an automaton: its name,
     * instructions, security, network and usage, as far as its server keeps them.
     */
    agentSettings(): HappyAgentAgentSettingsStore;
    /**
     * The crop every picture set on a task, a Space, a channel, an artifact, a
     * bot, or a team goes through, which then sends the square chosen;
     * undefined on a host without an image engine.
     */
    pictureCrop(): HappyAgentPictureCropStore | undefined;
    /** One conversation's pinned messages; absent on a server without pins. */
    messagePins(conversation: HappyMessagePinsConversation): HappyMessagePinsStore | undefined;
    /**
     * The reader's activity inbox, what concerns them directly (Activity's
     * "For you"); undefined without `capabilities.inbox`. Not `inbox()`, the
     * questions agents wait on.
     */
    activityInbox(): HappyInboxStore | undefined;
    /**
     * The reader's own conversation with a bot, made by the server if they
     * have none yet (`GET /v0/bots/:id`), as a search hit for a bot they have
     * never talked to opens it. Undefined where it cannot be read.
     */
    botConversationEnsure(botId: string): Promise<string | undefined>;
    /**
     * The read receipts of the reader's own messages in one conversation, on a
     * server that says `capabilities.readReceipts`.
     */
    receipts(conversation: HappyReceiptsConversation): HappyReceiptsStore | undefined;
    /**
     * Whether one member is online and what they say they are up to, on a server that says
     * `capabilities.presence` or `capabilities.userStatus`; undefined elsewhere.
     */
    userPresence(userId: string): HappyUserPresenceStore | undefined;
    /** The reader's own status and its editor, on a server that says `capabilities.userStatus`. */
    ownStatus(): HappyOwnStatusStore | undefined;
    /**
     * Whether teammates see the reader's location on their profile, on a server that says
     * `capabilities.userLocation`.
     */
    locationSharing(): HappyLocationSharingStore | undefined;
    /**
     * Whether this device's own location is shared with this server, where the host can read it
     * and the server says `capabilities.userLocation`.
     */
    deviceLocation(): HappyDeviceLocationStore | undefined;
    /** Starts keeping the server's record of this device's location as the person chose, if ever. */
    deviceLocationFollow(): void;
    /** Who is typing in one conversation, on a server that says `capabilities.typing`. */
    typing(conversation: HappyTypingConversation): HappyTypingStore | undefined;
    /** The authenticated person's Surface autojoin preference, materialized on first access. */
    surfaceSettings(): HappyAgentSurfaceSettingsStore;
    /**
     * This Happy Agent's own machine-wide instructions, as one editable document.
     * Materialized on first access and shared, so the settings window and
     * anything else showing them are looking at the same draft.
     */
    instructions(): HappyAgentInstructionsStore;
    /** This Happy Agent's machine-wide permission-review policy, as one editable document. */
    securityPolicy(): HappyAgentSecurityPolicyStore;
    /** Global write-only environment bundles, materialized while Settings reads them. */
    secrets(): HappyAgentSecretsStore;
    /** Settings › Secrets on Happy Cloud: the typed secret catalog; undefined anywhere else. */
    clusterSecrets(): HappyAgentClusterSecretsStore | undefined;
    /**
     * Settings › Policies on Happy Cloud: who may do what with the team's
     * computers, repositories, vaults, plugin installations and secrets.
     * Materialized on first access; undefined anywhere else.
     */
    policies(): HappyAgentPoliciesStore | undefined;
    /**
     * Enabled, ready global skills, which a composer offers before any agent
     * exists to answer for its own catalog. Materialized on first access.
     */
    globalSkills(): HappyAgentGlobalSkillsStore;
    /**
     * Settings › Skills: every skill agents see, ready or not, and the files
     * of the one open. Materialized on first access; a server without
     * `/v0/skills` says so through its `support`.
     */
    skills(): HappyAgentSkillsStore;
    /**
     * This Happy Agent's published artifacts: the catalog, the list beside a
     * chat, and the viewer. Materialized on first access; a daemon too old to
     * have artifacts says so through each surface's availability.
     */
    artifacts(): HappyAgentArtifacts;
    /**
     * The reader's feed on this Happy Agent: its unread count, its entries, and
     * the clusters it gathers from. Materialized on first access; a daemon too
     * old to keep a feed says so through each store's availability.
     */
    feed(): HappyAgentFeed;
    /**
     * Agents' live activities on a Happy Cloud server: the open ones the
     * reader can see, each agent's, and their history. Undefined anywhere
     * but Happy Cloud; a server whose health does not say
     * `capabilities.activities` says so through each store's availability.
     */
    activities(): HappyAgentActivities | undefined;
    /**
     * The widgets of a Happy Cloud server: named live Gen UI cards every
     * member sees. Undefined anywhere but Happy Cloud; a server whose health
     * does not say `capabilities.widgets` says so through its availability.
     */
    widgets(): HappyAgentWidgets | undefined;
    /**
     * The stickers the reader may send, on a Happy Cloud server; one that does
     * not say `capabilities.stickers` says so through its availability.
     */
    stickers(): HappyAgentStickers | undefined;
    /**
     * The team's memory on a Happy Cloud server, read-only: its graph and each
     * entity's page, live through `memory.changed`. Undefined anywhere but
     * Happy Cloud. A memory route refused because the person's account has not
     * installed Memory makes it unavailable in `featureAvailability()`.
     */
    teamMemory(): HappyAgentMemory | undefined;
    /**
     * Computer previews on a Happy Cloud server: the web pages and screen
     * streams agents opened on their computers. Undefined anywhere but Happy
     * Cloud; a server whose health does not say `capabilities.previews` says
     * so through each store's availability.
     */
    previews(): HappyAgentPreviews | undefined;
    /**
     * Automata on a Happy Cloud server: agents with a bot's identity whose
     * status people see, and whose chat is their root agent's ordinary
     * conversation shown with its replies alone. Undefined
     * anywhere but Happy Cloud; a server without them says so through the
     * list's availability.
     */
    automata(): HappyAgentAutomata | undefined;
    /**
     * The reader's own reads and mentions of agent conversations on a Happy
     * Cloud server. Undefined anywhere but Happy Cloud; a server without them
     * says so through availability.
     */
    conversationReads(): HappyAgentConversationReadsStore | undefined;
    /**
     * This Happy Agent's Surfaces: the catalog, the reader's sidebar of it, and
     * each todo list. Materialized on first access; a daemon too old to have
     * Surfaces says so through the catalog's availability.
     */
    surfaces(): HappyAgentSurfaces;
    /**
     * Who else on the team views the agent sessions and Surfaces this window
     * shows. Materialized on first access; outside team mode, or on a server
     * without viewers, each target says it is unavailable.
     */
    viewers(): HappyAgentViewers;
    /** The other people on the team `@` offers, held since the connection's bootstrap. */
    teammates(): readonly HappyAgentTeammate[];
    /** Everything an `@` token names beside files, for every composer that has one. */
    mentionSources(): HappyAgentMentionSources;
    /** Everyone on the team, the reader included, held since the connection's bootstrap. */
    team(): HappyAgentTeamRoster;
    /**
     * What this Happy Agent's search finds for the command palette's
     * query. Materialized on first access; a daemon without search
     * answers nothing, and the palette's own answer stands alone.
     */
    search(): HappyAgentSearchStore;
    /**
     * The document a presented-file preview shows, read into memory for the
     * host's viewer. Materialized on first access and shared, since one
     * preview shows one document at a time.
     */
    toolMediaDocument(): HappyAgentToolMediaDocumentStore;
    /**
     * The titles of agents messages name that the session list does not hold,
     * such as an archived subtask, read by id. Materialized on first access
     * and shared.
     */
    agentTitles(): HappyAgentAgentTitlesStore;
    /** Keep the searchable task directory current while a surface lists it. */
    taskDirectoryHold?(): () => void;
    /**
     * One workspace's local bridges: USB devices, Bluetooth adapters, and ports
     * of this computer, reaching that workspace's machine. Materialized per
     * workspace on first access and kept, starting nothing until it is read.
     * Absent where the host has nothing to bridge, as for the Happy Agent that
     * runs on this computer.
     */
    deviceBridges(groupId: HappyAgentGroupId): HappyAgentDeviceBridgesStore | undefined;
    /**
     * Whether this Happy Agent serves local bridges, for the control that offers
     * them. Absent exactly where `deviceBridges` is.
     */
    deviceBridgeSupport(): HappyAgentDeviceBridgeSupportStore | undefined;
    /**
     * Reads one bounded page of one checkout directory, or says the checkout
     * cannot be listed at all. Any other failure rejects.
     */
    workspaceFileTreeRead(
        groupId: HappyAgentGroupId,
        path: string,
        cursor?: string,
        contextAgent?: HappyAgentSessionId,
    ): Promise<HappyAgentWorkspaceFileTreeRead>;
    /**
     * Searches one checkout for `@`-mention candidates. A pure query: the result
     * is transient composer typeahead and never enters a durable snapshot.
     */
    filesSearch(
        groupId: HappyAgentGroupId,
        query: string,
        limit?: number,
    ): Promise<readonly HappyAgentFileSearchResult[]>;
    /**
     * Reads one existing text file from a project/worktree checkout. A file
     * belongs to the checkout rather than to any conversation open over it, so
     * it is addressed by the group.
     */
    workspaceFileRead(
        groupId: HappyAgentGroupId,
        path: string,
        signal?: AbortSignal,
        contextAgent?: HappyAgentSessionId,
    ): Promise<HappyAgentWorkspaceFileDocument>;
    /** Follows file-change hints only while a workspace surface is materialized. */
    workspaceFilesSubscribe(
        listener: (change: HappyAgentWorkspaceFilesChanged) => void,
    ): () => void;
    /**
     * Hints that a machine somewhere may have come or gone: a runner changed,
     * or the connection may have missed hearing so. Nothing says which agents
     * it serves, so a listener checks whatever was waiting on one.
     */
    computeRunnersSubscribe(listener: () => void): () => void;
    /**
     * Reads one workspace file as bytes, for showing it rather than editing it.
     * Makes no claim that the file is text, so an image or a video arrives whole.
     */
    /**
     * Where one workspace file's whole bytes are served for saving it to the
     * reader's machine. A Happy Cloud conversation's file is read from its
     * computer through the server, which answers it as an attachment; a local
     * one, from the host as its preview reads it.
     */
    workspaceFileDownloadUrl(
        groupId: HappyAgentGroupId,
        path: string,
        contextAgent?: HappyAgentSessionId,
    ): Promise<string>;
    workspaceFileBytesRead(
        groupId: HappyAgentGroupId,
        path: string,
        signal?: AbortSignal,
        contextAgent?: HappyAgentSessionId,
    ): Promise<HappyAgentWorkspaceFileBytes>;
    /**
     * The workspace a `happy://` or `happy-file://` file link reads from, after the host has said
     * the agent or workspace it names is there and ready to be read. Rejects
     * with a `UserError` naming the reason when it is not.
     */
    fileLinkWorkspaceResolve(target: HappyAgentFileLinkTarget): Promise<HappyAgentGroupId>;
    /**
     * Where one HTML document of a checkout is served as a page, for a viewer
     * that renders the document rather than its source.
     */
    htmlPreviewOpen(groupId: HappyAgentGroupId, path: string): Promise<string>;
    /**
     * Writes one existing text file back to its checkout, answering with the
     * identity the file now has. An accepted write is first-hand knowledge of
     * what the file says, so the surface that wrote it does not have to read it
     * back to find out.
     */
    workspaceFileWrite(
        groupId: HappyAgentGroupId,
        path: string,
        content: string,
        expectedHash: string | null,
    ): Promise<{ readonly hash: string }>;
    /** Where a file the reader chose lives on this machine, when it lives anywhere. */
    attachmentSourcePath(file: File): string | undefined;
    /** The files a paste copied that the browser's paste left out; none when the host cannot tell. */
    pastedFilesMissing(pasted: readonly File[]): Promise<readonly File[]>;
    /**
     * Whether an agent working in this group could open that path where it lies,
     * which is true exactly when its work happens on the reader's own machine.
     */
    attachmentSourceReachable(groupId: HappyAgentGroupId, sourcePath: string): Promise<boolean>;
    /**
     * Copies an attached file into a project or worktree checkout by value,
     * answering with the path it landed on relative to that checkout.
     */
    attachmentWrite(
        groupId: HappyAgentGroupId,
        name: string,
        content: string,
    ): Promise<{ readonly path: string }>;
    /**
     * Uploads one file to an agent's Happy Cloud conversation and answers the
     * block its message names it with. Present exactly on a Happy Cloud
     * connection, whose files never go into a checkout.
     */
    readonly attachmentUpload?: HappyAgentAttachmentPlacement["attachmentUpload"];
    readonly attachmentDownload?: HappyAgentAttachmentPlacement["attachmentDownload"];
    /**
     * Registers one folder on this Happy Agent's machine as a project and resolves with
     * the identity Happy Agent gave it. Nothing is started in it: a project is a folder
     * Happy Agent knows about, and a conversation in it is a separate decision.
     *
     * Happy Agent is authoritative for what may become a project and answers by
     * canonical path, so registering a folder it already holds returns the
     * project it already has rather than a second copy of it. A refusal arrives
     * as a displayable `UserError`.
     */
    projectAdd(path: string): Promise<HappyAgentProjectId>;
    /** Applications this host can open a project or worktree directory in. */
    openInTargetsRead(): Promise<HappyAgentOpenInTargets>;
    /**
     * Opens one project or worktree root in one of those applications, and makes
     * it the one this machine opened most recently.
     */
    openIn(groupId: HappyAgentGroupId, target: HappyAgentOpenInTarget): Promise<void>;
    /** Selects one file, relative to the group's root or absolute, in the machine's file manager. */
    fileReveal(groupId: HappyAgentGroupId, path: string): Promise<void>;
    /** Reads one changed text file from a project/worktree checkout. */
    changedFileRead(
        groupId: HappyAgentGroupId,
        path: string,
        change: HappyAgentGitChangedFile,
        signal?: AbortSignal,
    ): Promise<HappyAgentChangedFileDocument>;
    /**
     * Acquires a retained chat store for one session. Concurrent and later
     * acquisitions share its messages and model state. Releasing the last lease
     * pauses this store's projection; the Happy Agent-wide SSE cache continues following
     * the session and catches the store up when it is acquired again. A bounded
     * recent-chat cache disposes released stores when the live-store limit is exceeded.
     */
    chat(sessionId: HappyAgentSessionId): Promise<HappyAgentChatHandle>;
    /** Loads a session ahead of a likely `chat` acquisition, so that one opens at once. Only a hint. */
    chatPrefetch(sessionId: HappyAgentSessionId): void;
    toolDetailsRead?(sessionId: HappyAgentSessionId, messageId: string, toolCallId: string): void;
    processCommandsRead?(sessionId: HappyAgentSessionId): void;
    /** The conversations the sidebar draws and which are on screen, which the read-ahead loads first. */
    sidebarRowsUpdate(rows: SidebarReadAheadRows): void;
    /** Stops background synchronization for an archived chat; its store remains subject to the bounded cache. */
    chatArchive(sessionId: HappyAgentSessionId): void;
    /** Lets a restored chat resume background synchronization when it is acquired again. */
    chatRestore(sessionId: HappyAgentSessionId): void;
    /**
     * Opens one interactive terminal in a session's working directory. Unlike a
     * chat store these are not shared or reference-counted: two terminals in the
     * same session are two separate shells, which is the whole point of being able
     * to open more than one. Disposing the handle stops the remote terminal.
     */
    terminalOpen(sessionId: HappyAgentSessionId): HappyAgentTerminalHandle;
    [Symbol.dispose](): void;
}

export interface HappyAgentWorkspaceClientDeps {
    /** The local desktop pairs Happy Mobile through the guided setup. */
    readonly guidedMobileSetup?: boolean;
    /**
     * The connection's mobile connector, when its owner shares it with
     * onboarding. The owner disposes it; without one, the client makes its own.
     */
    readonly mobileConnector?: HappyAgentMobileConnectorStore;
    readonly client: HappyAgentClient;
    /** Happy Cloud's team key routes over this connection's transport. */
    readonly providerCredentials?: HappyAgentProviderCredentialsApi;
    /** The daemon's provider sign-in routes over this connection's transport. */
    readonly providerSignIn?: {
        readonly api: HappyAgentProviderSignInApi;
        /** Whether the daemon runs on this computer, where a browser sign-in can finish. */
        readonly daemonLocal: boolean;
    };
    /** The desktop shell's runner for this computer, for a Happy Cloud server. */
    readonly thisComputerHost?: HappyAgentThisComputerHost;
    /**
     * Happy Cloud's provider routes, on every Happy Cloud connection, in the
     * desktop and on the web. Its connections replace the configuration's
     * providers in the model pickers.
     */
    readonly cloudProviders?: HappyAgentCloudProvidersApi;
    /**
     * The desktop shell's listener for a subscription sign-in that redirects
     * back to this computer; absent on the web and older shells.
     */
    readonly cloudSignInListener?: HappyAgentCloudSignInListener;
    /** Called as each read of the Happy Cloud connections is sent. */
    readonly cloudProvidersRead?: () => void;
    /** Happy Cloud's own routes, on every Happy Cloud connection, in the desktop and on the web. */
    readonly cloudRequest?: HappyCloudRequest;
    /** Which quests and missions were folded on this computer. */
    readonly questFolds?: QuestFoldsPersistence;
    /** Streaming app reads and authenticated management requests on the connection. */
    readonly spaceTransport?: SpaceTransport;
    readonly messagingFileSave?: (data: Blob, name: string) => void;
    /** Another person's message arrived in a channel that notifies the reader. */
    readonly messagingMessageArrived?: (channelId: HappyMessagingChannelId) => void;
    /** A channel the reader was in is no longer theirs; see `HappyMessagingStoreDeps.channelRemoved`. */
    readonly messagingChannelRemoved?: (channelId: HappyMessagingChannelId) => void;
    /** A Happy Cloud server's own routes, and how this window drops the server. */
    readonly cloudServer?: {
        readonly serverName: string;
        readonly request: HappyCloudRequest;
        readonly serverForget: () => Promise<void>;
    };
    readonly cloudHost: HappyAgentCloudHost;
    readonly connection: HappyAgentConnection;
    readonly hostServices: HappyAgentHostServices;
    /** Stream-owned read authority for the project/workspace/session catalog. */
    readonly catalogSource: HappyAgentSessionCatalogSource;
    /**
     * Stream-owned feed of the questions this Happy Agent's agents are waiting on.
     * Omitted leaves the inbox unavailable rather than empty.
     */
    readonly inboxSource?: HappyAgentInboxSource;
    /**
     * Whether this host renders a document artifact of this media type inline,
     * such as a PDF where the window has a PDF viewer. Omitted offers every
     * document as its file.
     */
    readonly artifactDocumentInline?: (mimeType: string) => boolean;
    /**
     * Live feed of each provider account's plan usage. Omitted leaves usage
     * unavailable rather than empty.
     */
    readonly providerUsageSource?: HappyAgentProviderUsageSource;
    /** Reads `GET /v0/usage/daily`; omitted, Usage has no activity grid. */
    readonly dailyUsageRead?: (days: number, tz: string) => Promise<unknown>;
    /** Host-only profile read and mutation. Omitted on a node connection. */
    readonly profileSource?: HappyAgentProfileSource;
    readonly profileActions?: HappyAgentProfileActions;
    /** Opens and crops a picked profile photo; supplied with the profile by a host that has one. */
    readonly profilePhotoCodec?: HappyAgentProfilePhotoCodec;
    /** Opens the core transcript stream for one materialized chat. */
    readonly transcriptConnect: HappyAgentChatTranscriptConnect;
    /** Loads one session's transcript ahead of a likely open; see `chatPrefetch`. */
    readonly transcriptPrefetch?: (sessionId: HappyAgentSessionId) => void;
    /** Maximum number of leased chat stores that may keep a live transcript subscription. */
    readonly maxLiveChatSubscriptions?: number;
    /** Terminal failures emitted by the shared Happy Agent mutation authority. */
    readonly connectMutationSubscribe: (
        listener: (rejection: MutationRejectedDelta) => void,
    ) => () => void;
    readonly sessionListOutput?: (event: HappyAgentSessionListOutput) => void;
    readonly chatOutput?: (sessionId: HappyAgentSessionId, event: HappyAgentChatOutput) => void;
    readonly modelPreferencePersistence?: HappyAgentModelPreferencePersistence;
    /** Where this Happy Agent's tab and read memory is kept; omitted keeps it in memory. */
    readonly workspaceMemoryPersistence?: HappyAgentWorkspaceMemoryPersistence;
    /** Where the server's last word on having any stickers is kept; omitted keeps nothing. */
    readonly stickersAvailablePersistence?: HappyAgentStickersAvailablePersistence;
    /** Loads what runs widgets' scripts; omitted leaves their snapshots. */
    readonly widgetCore?: () => Promise<HappyAgentWidgetCore>;
    /** Where the preambles of widgets' scripts are kept on the device; omitted keeps none. */
    readonly widgetPreamblePersistence?: HappyAgentWidgetPreamblePersistence;
    /** Where widgets' pictures and pages, and the pages' base styles, are kept on this device. */
    readonly widgetFilePersistence?: HappyAgentWidgetFilePersistence;
    readonly widgetPageStylePersistence?: HappyAgentWidgetPageStylePersistence;
    /**
     * Builds the driver behind a terminal: the app-layer machinery that owns the
     * terminal protocol client and the VT emulator. Omitting it leaves terminals
     * unavailable — they report that instead of failing silently — which is what an
     * app with no emulator to offer should do.
     */
    readonly terminalDriverCreate?: TerminalDriverCreate;
    /**
     * The appearance a terminal opened right now should run in, read once per
     * terminal. It is a function rather than a value because the window's theme
     * changes over the life of this client, and each terminal keeps whichever
     * appearance was current when it started.
     */
    readonly terminalColorScheme: () => TerminalColorScheme;
    /** Whether the person is at this window, for what it says it views; omitted counts them always there. */
    readonly viewersActivity?: HappyAgentViewersActivity;
    /** The kind of device this window is, said with `active` to a server that hears it; omitted, never said. */
    readonly viewersDeviceKind?: UserDeviceKind;
    /** This device's ID, as its environment report names it, said with `active` to a server that keeps locations. */
    readonly viewersDeviceId?: string;
    /** The host's location service; omitted where it has none, and nothing about it is offered. */
    readonly deviceLocation?: HappyDeviceLocationHost;
    /** This installation as a GenUI Form's answer names it in the audit trail. */
    readonly formsDevice?: HappyAgentFormsDevice;
}

interface ChatBinding {
    count: number;
    readonly storePromise: Promise<HappyAgentChatStore>;
    store?: HappyAgentChatStore;
    activeUnsubscribe?: () => void;
    archived: boolean;
    lastUsedOrder: number;
    /** Ignores the archived snapshot retained until an unarchive is confirmed. */
    restoring: boolean;
}

/** Reads one page of a checkout directory through the daemon's own route. */
export async function happyAgentWorkspaceFileTreeRead(
    client: Pick<HappyAgentClient, "getFileTree">,
    groupId: HappyAgentGroupId,
    path: string,
    cursor?: string,
): Promise<HappyAgentWorkspaceFileTreeRead> {
    let page: Awaited<ReturnType<typeof client.getFileTree>>;
    try {
        page = await client.getFileTree(groupId, {
            ...(path === "" ? {} : { path }),
            ...(cursor === undefined ? {} : { cursor }),
            limit: 500,
        });
    } catch (error) {
        // A Happy Cloud server answers `no_compute` while the conversation has
        // nowhere to run and `runner_unavailable` while its machine is offline,
        // and a server without the route answers `501`. None is a read that
        // failed, so none is reported as one.
        if (error instanceof HappyAgentApiError) {
            if (error.code === "no_compute") return { kind: "unavailable", reason: "noCompute" };
            if (error.code === "runner_unavailable")
                return { kind: "unavailable", reason: "computeOffline" };
            if (error.status === 501) return { kind: "unavailable", reason: "unsupported" };
        }
        throw error;
    }
    const entries = page.entries.flatMap((entry) => {
        // `.git` is never a browsable project entry. Older daemons exposed it
        // and then refused expansion; newer ones omit it at the source.
        if (entry.name === ".git" || entry.type === "other") return [];
        return [
            {
                kind: entry.type === "directory" ? ("directory" as const) : ("file" as const),
                name: entry.name,
                path: entry.path,
            },
        ];
    });
    return {
        kind: "page",
        page: {
            entries,
            ...(page.nextCursor === null ? {} : { nextCursor: page.nextCursor }),
        },
    };
}

/** A Cloud chat always has an agent, even when it has no computer. */
export interface HappyAgentCloudFilesAt {
    readonly agentId: string;
    readonly computerId: string | null;
}

function cloudFileQuery(at: HappyAgentCloudFilesAt, path: string): AgentFileQuery {
    if (agentContextFilePathValid(path)) return { path };
    if (path.startsWith("/") && !path.startsWith("/computer/"))
        throw new UserError(t().desktop.fileLink.noSuchFile);
    if (at.computerId === null) throw new UserError(t().desktop.files.noComputer);
    return { computerId: at.computerId, path };
}

function cloudDirectoryQuery(at: HappyAgentCloudFilesAt, path: string): AgentFileTreeQuery {
    if (path === "/context") return { path };
    const query = cloudFileQuery(at, path);
    return query.computerId !== undefined && path === "" ? { computerId: query.computerId } : query;
}

/** Reads one page of a Cloud directory. Only computer directories require compute. */
export async function happyAgentCloudFileTreeRead(
    client: Pick<HappyAgentClient, "getAgentFileTree">,
    at: HappyAgentCloudFilesAt | null,
    path: string,
    cursor?: string,
): Promise<HappyAgentWorkspaceFileTreeRead> {
    if (
        at === null ||
        (at.computerId === null && path !== "/context" && !agentContextFilePathValid(path))
    )
        return { kind: "unavailable", reason: "noCompute" };
    const directory = cloudDirectoryQuery(at, path);
    if (directory.computerId === undefined)
        return contextTreeRead(client, at.agentId, path, cursor);
    return happyAgentWorkspaceFileTreeRead(
        {
            getFileTree: (_groupId, query, options) =>
                client.getAgentFileTree(at.agentId, { ...query, ...directory }, options),
        },
        at.agentId as HappyAgentGroupId,
        path,
        cursor,
    );
}

/** Reads one page of a task's Context, whose server says each file's size and time. */
async function contextTreeRead(
    client: Pick<HappyAgentClient, "getAgentFileTree">,
    agentId: string,
    path: string,
    cursor?: string,
): Promise<HappyAgentWorkspaceFileTreeRead> {
    let page: Awaited<ReturnType<typeof client.getAgentFileTree>>;
    try {
        page = await client.getAgentFileTree(agentId, {
            path: path as "/context" | `/context/${string}`,
            ...(cursor === undefined ? {} : { cursor }),
            limit: 500,
        });
    } catch (error) {
        // The folder itself always exists, so its own refusal is about the task.
        if (
            path !== "/context" &&
            error instanceof HappyAgentApiError &&
            (error.status === 404 || error.status === 400)
        )
            return { kind: "gone" };
        if (error instanceof HappyAgentApiError && error.status === 501)
            return { kind: "unavailable", reason: "unsupported" };
        throw error;
    }
    const entries = page.entries.flatMap(({ name, path: entryPath, type, size, modified }) =>
        (type === "file" || type === "directory") &&
        !name.includes("/") &&
        entryPath === `${path}/${name}` &&
        agentContextFilePathValid(entryPath)
            ? [{ kind: type, name, path: entryPath, size, modified }]
            : [],
    );
    return {
        kind: "page",
        page: {
            entries,
            ...(page.nextCursor === null ? {} : { nextCursor: page.nextCursor }),
        },
    };
}

/** What a file's name says it is; `application/octet-stream` when it says nothing known. */
export function happyAgentFileMediaType(name: string): string {
    const dot = name.lastIndexOf(".");
    const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
    return CLOUD_PREVIEW_CONTENT_TYPE[extension] ?? "application/octet-stream";
}

/**
 * Media types a Happy Cloud file is previewed as, by extension: the same ones
 * the desktop host previews a local file as.
 */
const CLOUD_PREVIEW_CONTENT_TYPE: Readonly<Record<string, string>> = {
    aac: "audio/aac",
    avif: "image/avif",
    bmp: "image/bmp",
    flac: "audio/flac",
    gif: "image/gif",
    heic: "image/heic",
    ico: "image/x-icon",
    jpeg: "image/jpeg",
    jpg: "image/jpeg",
    m4a: "audio/mp4",
    m4v: "video/x-m4v",
    mkv: "video/x-matroska",
    mov: "video/quicktime",
    mp3: "audio/mpeg",
    mp4: "video/mp4",
    ogg: "audio/ogg",
    pdf: "application/pdf",
    png: "image/png",
    svg: "image/svg+xml",
    tiff: "image/tiff",
    wav: "audio/wav",
    webm: "video/webm",
    webp: "image/webp",
};

/**
 * One Happy Cloud file for showing, read where its save reads it: the server's
 * download route answers the bytes typed by extension, a range of them if
 * asked, so a picture or a video fetches it itself and nothing holds it whole.
 * The file's folder is listed first, which says the file is there and gives its
 * size and modification time without reading it; the two stand for its version,
 * and a changed file gets a new address, so the preview fetches it again.
 */
export async function happyAgentCloudFileBytesRead(
    client: Pick<HappyAgentClient, "agentFileDownloadUrl" | "getAgentFileTree">,
    at: HappyAgentCloudFilesAt | null,
    path: string,
    signal?: AbortSignal,
): Promise<HappyAgentWorkspaceFileBytes> {
    if (at === null) throw new UserError(t().desktop.files.noComputer);
    const file = cloudFileQuery(at, path);
    const slash = path.lastIndexOf("/");
    const folder = slash < 0 ? "" : path.slice(0, slash);
    const name = path.slice(slash + 1);
    let cursor: string | undefined;
    for (;;) {
        const page = await client.getAgentFileTree(
            at.agentId,
            {
                ...cloudDirectoryQuery(at, folder),
                ...(cursor === undefined ? {} : { cursor }),
                limit: 500,
            },
            { signal },
        );
        const entry = page.entries.find(
            (candidate) =>
                candidate.name === name &&
                (file.computerId !== undefined || candidate.path === path),
        );
        if (entry !== undefined) {
            if (entry.type === "directory")
                throw new UserError(t().desktop.files.isFolder({ name }));
            // A sandbox without `stat` leaves both unknown (`null`).
            const size = entry.size ?? 0;
            const version = `${entry.size ?? ""}:${entry.modified ?? ""}`;
            const url = client.agentFileDownloadUrl(at.agentId, file);
            return {
                path,
                contentType: happyAgentFileMediaType(name),
                // The fragment never reaches the server; it only makes a new
                // version a new address.
                url: `${url}#v=${encodeURIComponent(version)}`,
                size,
                hash: version,
            };
        }
        if (page.nextCursor === null)
            throw new UserError(t().desktop.files.noLongerThere({ name }));
        cursor = page.nextCursor;
    }
}

/** Why a changed file shows no diff on a server that cannot read its old side. */
export const happyAgentDiffUnavailable = (): string => t().desktop.files.diffUnavailable;

async function changedFileRead(
    client: Pick<HappyAgentClient, "readFile" | "readFileRevision">,
    groupId: HappyAgentGroupId,
    path: string,
    change: HappyAgentGitChangedFile,
    signal?: AbortSignal,
): Promise<HappyAgentChangedFileDocument> {
    const oldPath = change.previousPath ?? path;
    const oldContent =
        change.status === "added" ||
        change.status === "untracked" ||
        change.baseRevision === undefined
            ? ""
            : happyAgentTextDecodeBase64(
                  (
                      await client
                          .readFileRevision(
                              groupId,
                              { path: oldPath, revision: change.baseRevision },
                              { signal },
                          )
                          .catch((error: unknown) => {
                              // A Happy Cloud server from before file revisions
                              // cannot give the old side, so there is no diff.
                              if (error instanceof HappyAgentApiError && error.status === 501)
                                  throw new UserError(
                                      happyAgentDiffUnavailable(),
                                      "diffUnavailable",
                                      error,
                                  );
                              throw error;
                          })
                  ).content,
              );
    const current =
        change.status === "deleted" ? undefined : await client.readFile(groupId, path, { signal });
    return happyAgentChangedFileProject({
        path,
        ...(oldPath === path ? {} : { oldPath }),
        oldContent,
        newContent: current === undefined ? "" : happyAgentTextDecodeBase64(current.content),
        ...(current === undefined ? {} : { hash: current.hash }),
    });
}

/**
 * Composition root for a direct Happy Agent client: it owns the stateless `/v0`
 * client, the live connection, model store, session list, and retained chats.
 * Chat projections run only while leased; their state remains in memory, while
 * the one connection-wide SSE cache follows materialized sessions between views.
 */
export function happyAgentWorkspaceClientCreate(
    deps: HappyAgentWorkspaceClientDeps,
): HappyAgentWorkspaceClient {
    const configuredMaxLiveChatSubscriptions = deps.maxLiveChatSubscriptions;
    const maxLiveChatSubscriptions =
        configuredMaxLiveChatSubscriptions === undefined ||
        !Number.isFinite(configuredMaxLiveChatSubscriptions)
            ? 8
            : Math.max(1, Math.floor(configuredMaxLiveChatSubscriptions));
    const cloudProvidersStore = deps.cloudProviders
        ? happyAgentCloudProvidersStoreCreate({
              api: deps.cloudProviders,
              sync: deps.connection.sync,
              ...(deps.cloudSignInListener ? { listener: deps.cloudSignInListener } : {}),
              ...(deps.cloudProvidersRead ? { onListRead: deps.cloudProvidersRead } : {}),
          })
        : undefined;
    const models = happyAgentModelStoreCreate({
        catalogRead: async () => happyAgentModelCatalogProject(await deps.connection.configRead()),
        serverDefaultSave: async (defaults) =>
            happyAgentModelCatalogProject((await deps.client.patchConfig({ defaults })).config),
        catalogCurrent: () => {
            const config = deps.connection.config();
            return config === undefined ? undefined : happyAgentModelCatalogProject(config);
        },
        catalogSubscribe: (listener) =>
            deps.connection.configSubscribe((config) =>
                listener(happyAgentModelCatalogProject(config)),
            ),
        ...(cloudProvidersStore ? { providers: cloudProvidersStore } : {}),
        ...(deps.modelPreferencePersistence
            ? { preferencePersistence: deps.modelPreferencePersistence }
            : {}),
    });
    const memory = happyAgentWorkspaceMemoryStoreCreate(deps.workspaceMemoryPersistence);
    // Happy Cloud's own routes are present exactly on a Happy Cloud connection.
    const attachmentPlacement = happyAgentAttachmentPlacementCreate(
        deps.hostServices,
        deps.cloudRequest,
    );
    let sessionListStore: HappyAgentSessionListStore | undefined;
    /** Surface chat workspaces, which the Surfaces learn and the conversation list accepts. */
    const surfaceChatGroups = happyAgentSurfaceChatGroupsCreate();
    let agentIdentities: HappyAgentAgentIdentitySource | undefined;
    let inboxStore: HappyAgentInboxStore | undefined;
    let providerUsageStore: HappyAgentProviderUsageStore | undefined;
    let happyIntegrationStore: HappyAgentIntegrationStore | undefined;
    let ownMobileConnectorStore: HappyAgentMobileConnectorStore | undefined;
    const mobileConnectorStore = (): HappyAgentMobileConnectorStore =>
        deps.mobileConnector ??
        (ownMobileConnectorStore ??= happyAgentMobileConnectorStoreCreate({
            client: deps.client,
            sync: deps.connection.sync,
        }));
    let cloudStore: HappyAgentCloudStore | undefined;
    let teamsStore: HappyAgentTeamsStore | undefined;
    let profileStore: HappyAgentProfileStore | undefined;
    let providersStore: HappyAgentProvidersStore | undefined;
    let providerSignInStore: HappyAgentProviderSignInStore | undefined;
    let thisComputerStore: HappyAgentThisComputerOwner | undefined;
    let cloudUsageStore: HappyAgentCloudUsageStore | undefined;
    let repositoriesStore: HappyAgentRepositoriesStore | undefined;
    let onboardingSettingsStore: HappyAgentOnboardingSettingsStore | undefined;
    let homeCardsStore: HappyAgentHomeCardsStore | undefined;
    let paymentsStore: HappyAgentPaymentsStore | undefined;
    let pluginsStore: HappyAgentPluginsStore | undefined;
    let genUiActions: HappyAgentGenUiActions | undefined;
    let genUiActionResults: HappyAgentGenUiActionResultsStore | undefined;
    let genUiForms: HappyAgentGenUiFormsStore | undefined;
    let formRequests: HappyAgentFormRequestsStore | undefined;
    let formRequestsPreview: HappyAgentFormRequestsStore | undefined;
    let computeStore: HappyAgentComputeStore | undefined;
    let tunnelsStore: HappyAgentTunnelsStore | undefined;
    let sandboxesStore: HappyAgentSandboxesStore | undefined;
    let questsStore: HappyAgentQuestsStore | undefined;
    let questMissions: HappyAgentQuestMissions | undefined;
    /** Whether the server's config last said that quests are on; undefined until it said so. */
    let questsOn: boolean | undefined;
    let taskArtifacts: TaskArtifactAccess | undefined;
    let questRequests: ReturnType<typeof questRequestCreate> | undefined;
    /** The quest routes' requests, none of which waits for good. */
    const questRequestOf = (request: HappyCloudRequest): HappyCloudRequest =>
        (questRequests ??= questRequestCreate({ request, sync: deps.connection.sync })).request;
    /**
     * Whether the artifacts of tasks named anywhere on this connection are still the reader's
     * to read. It is there once quests are: their news is what says access may have changed.
     */
    const taskArtifactsOf = (request: HappyCloudRequest): TaskArtifactAccess => {
        if (taskArtifacts) return taskArtifacts;
        const access = (taskArtifacts = taskArtifactAccessCreate({
            request: questRequestOf(request),
            sync: deps.connection.sync,
            route: {
                get() {
                    const health = deps.connection.sync.health();
                    const config = deps.connection.config();
                    if (!health) return undefined;
                    // The same servers that have quests' missions have the route.
                    if (!happyAgentHealthCapability(health, "questMissions")) return "absent";
                    if (!config) return undefined;
                    const { shown } = happyAgentTaskContentConfigRead({ config });
                    return shown.includes("artifact") ? "on" : "off";
                },
                subscribe: deps.connection.configSubscribe,
                check: () => deps.connection.configCheck?.(),
            },
            ...(deps.viewersActivity ? { activity: deps.viewersActivity } : {}),
        }));
        const directory = deps.connection.taskAccess;
        if (directory)
            access.hold({
                held: directory.artifacts,
                judged(verdicts) {
                    const gone = taskArtifactsGone(verdicts);
                    if (gone.length > 0) directory.gone(new Set(gone));
                },
                // Its rows are the reader's own tasks, which their own events and reads keep right.
                withheld: () => undefined,
            });
        // Each of these is made when first asked for, which may be later than this.
        for (const holder of [
            () => taskContents?.taskArtifacts,
            () => agentTitles?.taskArtifacts,
            () => feed?.taskArtifacts,
            () => linkPreviewsStore?.taskArtifacts,
            () => search?.taskArtifacts,
        ])
            access.hold({
                held: () => holder()?.held?.() ?? [],
                named: () => holder()?.named?.() ?? [],
                judged: (verdicts) => holder()?.judged(verdicts),
                withheld: (agentIds, why) => holder()?.withheld(agentIds, why),
                returned: (agentIds) => holder()?.returned?.(agentIds),
            });
        return access;
    };
    /** A task went, or some may have: whatever names it lets go in the same moment, or asks again. */
    const taskAccessStop = deps.connection.taskAccess?.subscribe((lost) => {
        if (disposed || !deps.cloudRequest) return;
        activityInboxStore?.taskAccessChanged(lost);
        if (lost === null) {
            feed?.taskAccessChanged(null);
            activities?.accessChanged(null);
            agentTitles?.reread();
            linkPreviewsStore?.agentsReread();
            search?.reread();
            return;
        }
        // Its own agent, and those of it that anything here has read about.
        const agentIds = new Set([
            ...(lost.agentId === undefined ? [] : [lost.agentId]),
            ...(agentTitles?.ofTask(lost.taskId) ?? []),
            ...(feed?.agentsOfTask(lost.taskId) ?? []),
        ]);
        taskArtifactsOf(deps.cloudRequest).lost([...agentIds]);
        feed?.taskAccessChanged(lost);
        for (const agentId of agentIds) activities?.accessChanged(agentId);
        if (lost.agentId !== undefined) return;
        // Whatever else names it, its agent alone would tell.
        if (agentIds.size === 0) activities?.accessChanged(null);
        linkPreviewsStore?.agentsReread();
        search?.reread();
    });
    // An older server says nothing to someone who only had an entry about a task,
    // such as a mention in it: coming back to the window asks again.
    const activityReturnStop = deps.connection.taskAccess
        ? deps.viewersActivity?.subscribe(() => {
              if (disposed || !deps.viewersActivity?.active()) return;
              activityInboxStore?.taskAccessChanged(null);
              feed?.listedCheck();
              // A change to it can come without an event.
              deps.connection.configCheck?.();
          })
        : undefined;
    let linksStore: HappyAgentLinksStore | undefined;
    let resourceNamesStore: HappyAgentResourceNamesStore | undefined;
    // Cloud includes the same effective settings in bootstrap and GET /v0/config.
    const configFollow = (listener: (config: DaemonConfig) => void) => {
        const stop = deps.connection.configSubscribe(listener);
        const current = deps.connection.config();
        if (current) listener(current);
        return stop;
    };
    let taskContents: ReturnType<typeof happyAgentTaskContentsCreate> | undefined;
    const taskContentsHost = () => {
        if (disposed) throw new Error("The Happy Agent client is disposed.");
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (taskContents ??= happyAgentTaskContentsCreate({
            configFollow,
            request,
            client: deps.client,
            sync: deps.connection.sync,
            artifacts: {
                client: deps.client,
                memoryAccess: happyAgentArtifactMemoryAccessClientCreate(request),
                personSeen: (userId) => {
                    if (!disposed) workspace.artifacts().people().userNameRequest(userId);
                },
                ...(deps.artifactDocumentInline
                    ? { documentInline: deps.artifactDocumentInline }
                    : {}),
                ...(deps.hostServices.taskArtifactSiteOpen
                    ? {
                          siteOpen: deps.hostServices.taskArtifactSiteOpen.bind(deps.hostServices),
                      }
                    : {}),
            },
        }));
    };
    let teamProjects: HappyAgentTeamProjects | undefined;
    let cloudDevicesStore: HappyCloudDevicesStore | undefined;
    const computerMonitors = new Map<string, HappyAgentSystemMonitorStore>();
    let featureAvailability:
        | { readonly store: FeatureAvailabilityStore; readonly writer: FeatureAvailabilityWriter }
        | undefined;
    const featureAvailabilityOf = (request: HappyCloudRequest) =>
        (featureAvailability ??= featureAvailabilityStoreCreate({
            request,
            sync: deps.connection.sync,
            ...(deps.viewersActivity ? { activity: deps.viewersActivity } : {}),
        }));
    /** The pipeline routes' requests, whose refusal while Pipelines are uninstalled hides them here. */
    let pipelineRequest: HappyCloudRequest | undefined;
    const pipelineRequestOf = (request: HappyCloudRequest): HappyCloudRequest =>
        (pipelineRequest ??= featureAvailabilityOf(request).writer.requestWatch(request));
    let cloudTeamsStore: HappyCloudTeamsStore | undefined;
    let spaces: HappyAgentSpaces | undefined;
    let mentionSources: HappyAgentMentionSources | undefined;
    let handbookStore: HappyAgentHandbookStore | undefined;
    let pipelinesStore: PipelinesStore | undefined;
    const pipelineStores = new Map<string, PipelineStore>();
    let pipelineRunCache: PipelineRunCache | undefined;
    const pipelineRunCacheOf = (request: HappyCloudRequest): PipelineRunCache =>
        (pipelineRunCache ??= pipelineRunCacheCreate({
            create: (runId) =>
                pipelineRunStoreCreate({
                    runId,
                    request: pipelineRequestOf(request),
                    sync: deps.connection.sync,
                }),
        }));
    const pipelineNodeLogStores = new Map<string, PipelineNodeLogStore>();
    let linkPreviewsStore: ReturnType<typeof linkPreviewsStoreCreate> | undefined;
    let dailyUsageStore: HappyAgentDailyUsageStore | undefined;
    let membersStore: HappyAgentMembersStore | undefined;
    let memberActivityStore: HappyAgentMemberActivityStore | undefined;
    let messaging:
        | { readonly store: HappyMessagingStore; readonly writer: HappyMessagingStoreWriter }
        | undefined;
    const messagingOf = (request: HappyCloudRequest) =>
        (messaging ??= happyMessagingStoreCreate({
            configFollow,
            request,
            endpoint: deps.client.endpoint,
            sync: deps.connection.sync,
            team: () => deps.connection.team(),
            ...(deps.messagingMessageArrived
                ? { messageArrived: deps.messagingMessageArrived }
                : {}),
            ...(deps.messagingChannelRemoved
                ? { channelRemoved: deps.messagingChannelRemoved }
                : {}),
        }));
    const messagingChannelStores = new Map<HappyMessagingChannelId, HappyMessagingChannelStore>();
    const messagingSideStores = new Map<HappyMessagingChannelId, HappyMessagingSideStore>();
    const pageSideStores = new Map<string, HappyMessagingSideStore>();
    const userProfileStores = new Map<string, HappyAgentUserProfileStore>();
    const checkoutStores = new Map<string, HappyAgentCheckoutsStore>();
    const cloudChatAccountStores = new Map<string, HappyAgentCloudChatAccountStore>();
    /** The last tree asked for, by its task's agent. */
    const taskCheckoutStores = new Map<
        string,
        { readonly key: string; readonly store: HappyAgentCheckoutsStore }
    >();
    let taskRepositoriesStore: HappyAgentTaskRepositoriesStore | undefined;
    let voiceSettingsStore: HappyAgentVoiceSettingsStore | undefined;
    let taskSettingsStore: HappyAgentTaskSettingsStore | undefined;
    let sidebarSettingsStore: HappyAgentSidebarSettingsStore | undefined;
    let sidebarLayoutStore: HappyAgentSidebarLayoutStore | undefined;
    let sharesStore: HappyAgentSharesStore | undefined;
    let peopleShareStore: HappyAgentPeopleShareStore | undefined;
    let entityAvatarsStore: HappyAgentEntityAvatarsStore | undefined;
    let agentSettingsStore: HappyAgentAgentSettingsStore | undefined;
    let pictureCropStore: HappyAgentPictureCropStore | undefined;
    /** Each conversation's pins, by kind and ID; each opens nothing until shown. */
    const messagePinsStores = new Map<string, HappyMessagePinsStore>();
    const messagePinsId = cuid2Create(Date.now);
    let activityInboxStore: ReturnType<typeof happyInboxStoreCreate> | undefined;
    const receiptsStores = new Map<string, HappyReceiptsStore>();
    const typingStores = new Map<string, HappyTypingStore>();
    const userPresenceStores = new Map<string, HappyUserPresenceStore>();
    let ownStatusStore: HappyOwnStatusStore | undefined;
    let locationSharingStore: HappyLocationSharingStore | undefined;
    let deviceLocationStore: HappyDeviceLocationStore | undefined;
    const deviceLocationOf = (host: HappyDeviceLocationHost): HappyDeviceLocationStore =>
        (deviceLocationStore ??= happyDeviceLocationStoreCreate({
            client: deps.client,
            sync: deps.connection.sync,
            host,
            viewerId: () => deps.connection.team().viewerId,
        }));
    let surfaceSettingsStore: HappyAgentSurfaceSettingsStore | undefined;
    let instructionsStore: HappyAgentInstructionsStore | undefined;
    let securityPolicyStore: HappyAgentSecurityPolicyStore | undefined;
    let secretsStore: HappyAgentSecretsStore | undefined;
    let clusterSecretsStore: HappyAgentClusterSecretsStore | undefined;
    let policiesStore: HappyAgentPoliciesStore | undefined;
    let globalSkillsStore: HappyAgentGlobalSkillsStore | undefined;
    let skillsStore: HappyAgentSkillsStore | undefined;
    let artifacts: HappyAgentArtifacts | undefined;
    let activities: ReturnType<typeof happyAgentActivitiesCreate> | undefined;
    const activitiesOf = (): HappyAgentActivities | undefined => {
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (activities ??= happyAgentActivitiesCreate({
            request,
            sync: deps.connection.sync,
            endpoint: deps.client.endpoint,
        }));
    };
    let widgets: HappyAgentWidgets | undefined;
    const widgetsOf = (): HappyAgentWidgets | undefined => {
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (widgets ??= happyAgentWidgetsCreate({
            request,
            sync: deps.connection.sync,
            ...(deps.spaceTransport ? { response: deps.spaceTransport.response } : {}),
            idCreate: () => globalThis.crypto.randomUUID(),
            ...(deps.widgetCore ? { core: deps.widgetCore } : {}),
            ...(deps.widgetPreamblePersistence
                ? { preamblePersistence: deps.widgetPreamblePersistence }
                : {}),
            ...(deps.widgetFilePersistence ? { filePersistence: deps.widgetFilePersistence } : {}),
            ...(deps.widgetPageStylePersistence
                ? { pageStylePersistence: deps.widgetPageStylePersistence }
                : {}),
        }));
    };
    let stickers: HappyAgentStickers | undefined;
    const stickersOf = (): HappyAgentStickers | undefined => {
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (stickers ??= happyAgentStickersCreate({
            request,
            sync: deps.connection.sync,
            endpoint: deps.client.endpoint,
            ...(deps.stickersAvailablePersistence
                ? { availablePersistence: deps.stickersAvailablePersistence }
                : {}),
        }));
    };
    let teamMemory: HappyAgentMemory | undefined;
    const teamMemoryOf = (): HappyAgentMemory | undefined => {
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (teamMemory ??= happyAgentMemoryCreate({
            request: featureAvailabilityOf(request).writer.requestWatch(request),
            sync: deps.connection.sync,
        }));
    };
    let previews: HappyAgentPreviews | undefined;
    const previewsOf = (): HappyAgentPreviews | undefined => {
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (previews ??= happyAgentPreviewsCreate({ request, sync: deps.connection.sync }));
    };
    let automata: HappyAgentAutomata | undefined;
    let conversationReads:
        | (HappyAgentConversationReadsStore & { [Symbol.dispose](): void })
        | undefined;
    const automataOf = (): HappyAgentAutomata | undefined => {
        const request = deps.cloudRequest;
        if (!request) return undefined;
        return (automata ??= happyAgentAutomataCreate({
            request,
            sync: deps.connection.sync,
            endpoint: deps.client.endpoint,
        }));
    };
    /**
     * How a conversation's transcript is shown: an automaton's root agent's
     * with only people's messages and its replies, as the server's automata
     * list says which agents those are; every other one in full.
     */
    const automataTranscriptDisplay = (
        sessionId: HappyAgentSessionId,
    ): HappyAgentTranscriptDisplaySource | undefined => {
        const list = automataOf()?.list();
        if (!list) return undefined;
        return {
            get: () =>
                list.get().automata.some((automaton) => automaton.agentId === sessionId)
                    ? "automatonReplies"
                    : "full",
            subscribe: list.subscribe,
        };
    };
    let feed: ReturnType<typeof happyAgentFeedCreate> | undefined;
    const feedOf = (): HappyAgentFeed =>
        (feed ??= happyAgentFeedCreate({
            client: deps.client,
            sync: deps.connection.sync,
            ...(deps.cloudRequest ? { happyCloud: true } : {}),
            // Activity entries are named by the activities they are about.
            activityReferences: () => activitiesOf()?.references(),
            agentNamed: () => taskArtifacts?.changed(),
            // Artifact entries are named by their live titles, which the artifacts own.
            artifactTitles: () => workspace.artifacts().titles(),
        }));
    let surfaces: HappyAgentSurfaces | undefined;
    let search: ReturnType<typeof happyAgentSearchStoreCreate> | undefined;
    let viewers: HappyAgentViewers | undefined;
    let toolMediaDocument: HappyAgentToolMediaDocumentStore | undefined;
    let agentTitles: ReturnType<typeof happyAgentAgentTitlesStoreCreate> | undefined;
    const deviceBridgeStores = new Map<HappyAgentGroupId, HappyAgentDeviceBridgesStore>();
    let deviceBridgeSupport: HappyAgentDeviceBridgeSupportStore | undefined;
    const chats = new Map<HappyAgentSessionId, ChatBinding>();
    // Cold views retain their explicit reading choices after the chat's
    // subscription and projected transcript have been evicted.
    const expandedMessages = new Map<HappyAgentSessionId, ReadonlySet<string>>();
    let disposed = false;
    let chatUseOrder = 0;

    /**
     * The owner-only catalog input every materialized conversation follows:
     * this connection's catalog, as the model store holds it now and whenever
     * it changes.
     */
    const catalogFollow = (listener: (catalog: HappyAgentModelCatalog) => void): (() => void) => {
        let last: HappyAgentModelCatalog | undefined;
        const deliver = (): void => {
            const snapshot = models.get();
            if (snapshot.type !== "ready" || snapshot.catalog === last) return;
            last = snapshot.catalog;
            listener(snapshot.catalog);
        };
        const unsubscribe = models.subscribe(deliver);
        deliver();
        return unsubscribe;
    };

    /**
     * A released chat has no transcript listener, but its ChatStore used to
     * remain in this map forever (including its mutation listener and projected
     * entries). Keep a small recent set and dispose the oldest released stores;
     * the connection-wide session cache remains responsible for complete
     * inactive messages.
     */
    const evictReleasedChats = (protectedSessionId?: HappyAgentSessionId): void => {
        while (chats.size > maxLiveChatSubscriptions) {
            const candidate = [...chats.entries()]
                .filter(
                    ([sessionId, binding]) =>
                        sessionId !== protectedSessionId &&
                        binding.count === 0 &&
                        binding.store !== undefined &&
                        !binding.store.hasPendingMutations(),
                )
                .sort((left, right) => left[1].lastUsedOrder - right[1].lastUsedOrder)[0];
            if (candidate === undefined) return;
            const [sessionId, binding] = candidate;
            binding.activeUnsubscribe?.();
            binding.activeUnsubscribe = undefined;
            const expanded = binding.store?.get().expandedMessageIds;
            if (expanded && expanded.size > 0) expandedMessages.set(sessionId, expanded);
            else expandedMessages.delete(sessionId);
            binding.store?.[Symbol.dispose]();
            chats.delete(sessionId);
        }
    };

    const admitChat = (sessionId: HappyAgentSessionId): void => {
        evictReleasedChats(sessionId);
        const binding = chats.get(sessionId);
        if (binding !== undefined && binding.count > 0) return;
        const live = [...chats.values()].filter((candidate) => candidate.count > 0).length;
        if (live >= maxLiveChatSubscriptions) {
            throw new Error(
                `The maximum of ${String(maxLiveChatSubscriptions)} live chat subscriptions is already in use.`,
            );
        }
    };

    const chatDeactivate = (binding: ChatBinding): void => {
        binding.activeUnsubscribe?.();
        binding.activeUnsubscribe = undefined;
    };

    const chatActivate = (binding: ChatBinding): void => {
        const store = binding.store;
        if (
            store === undefined ||
            binding.archived ||
            binding.count === 0 ||
            binding.activeUnsubscribe !== undefined
        ) {
            return;
        }
        const archivedRead = (): void => {
            const archived = store.get().archived;
            // Restoring starts against the last archived snapshot. Keep this
            // watcher alive until the connection publishes the host's false;
            // only a later true is another archive.
            if (binding.restoring) {
                if (archived) return;
                binding.restoring = false;
            }
            binding.archived = archived;
            if (archived) chatDeactivate(binding);
        };
        const unsubscribe = store.subscribe(archivedRead);
        binding.activeUnsubscribe = unsubscribe;
        archivedRead();
    };

    /**
     * Where a Happy Cloud conversation's files are read: undefined anywhere but Happy Cloud, and
     * null when the requested agent is unknown.
     */
    const cloudFilesAt = (
        groupId: HappyAgentGroupId,
        contextAgent?: HappyAgentSessionId,
    ): HappyAgentCloudFilesAt | null | undefined => {
        if (!deps.connection.happyCloud) return undefined;
        // The transcript can be on screen before the computer catalog knows its agent.
        if (contextAgent !== undefined) return { agentId: contextAgent, computerId: null };
        return deps.connection.conversationAt(groupId) ?? null;
    };
    /** The cloud's agent file routes in the shape the workspace reads take. */
    const cloudFilesClient = (
        at: HappyAgentCloudFilesAt | null,
    ): Pick<HappyAgentClient, "readFile" | "readFileRevision"> => {
        if (at?.computerId == null) {
            const refuse = () => Promise.reject(new UserError(t().desktop.files.noComputer));
            return { readFile: refuse, readFileRevision: refuse };
        }
        const computerId = at.computerId;
        return {
            readFile: (_groupId, path, options) =>
                deps.client.readAgentFile(at.agentId, { computerId, path }, options),
            readFileRevision: (_groupId, query, options) =>
                deps.client.readAgentFileRevision(at.agentId, { ...query, computerId }, options),
        };
    };

    const workspace: HappyAgentWorkspaceClient = {
        ...(deps.connection.happyCloud ? { happyCloud: true as const } : {}),
        ...(deps.connection.taskAccess
            ? { taskAccessSubscribe: deps.connection.taskAccess.subscribe }
            : {}),
        models,
        memory,
        catalogRead: () => models.load().then((snapshot) => snapshot.catalog),
        changedFileRead: (groupId, path, change, signal) => {
            const cloud = cloudFilesAt(groupId);
            return changedFileRead(
                cloud === undefined ? deps.client : cloudFilesClient(cloud),
                groupId,
                path,
                change,
                signal,
            );
        },
        workspaceFileTreeRead: (groupId, path, cursor, contextAgent) => {
            const cloud = cloudFilesAt(groupId, contextAgent);
            return cloud === undefined
                ? happyAgentWorkspaceFileTreeRead(deps.client, groupId, path, cursor)
                : happyAgentCloudFileTreeRead(deps.client, cloud, path, cursor);
        },
        filesSearch: async (groupId, query, limit) =>
            // Happy Cloud has no file search route: it offers no file to mention.
            deps.connection.happyCloud
                ? []
                : (
                      await deps.client.searchFiles(groupId, {
                          query,
                          ...(limit === undefined ? {} : { limit }),
                      })
                  ).files.map((file) => ({ fileName: file.fileName, path: file.path })),
        workspaceFileRead: async (groupId, path, signal, contextAgent) => {
            const cloud = cloudFilesAt(groupId, contextAgent);
            if (cloud === null) throw new UserError(t().desktop.files.noComputer);
            const file =
                cloud === undefined
                    ? await deps.client.readFile(groupId, path, { signal })
                    : await deps.client.readAgentFile(cloud.agentId, cloudFileQuery(cloud, path), {
                          signal,
                      });
            return { path, content: happyAgentTextDecodeBase64(file.content), hash: file.hash };
        },
        workspaceFilesSubscribe(listener) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const connection = deps.connection.connectGroups({
                onChange: () => undefined,
                onDelta: (delta) => {
                    if (delta.type !== "files_changed") return;
                    listener({
                        groupId: delta.workspaceId as HappyAgentGroupId,
                        paths: delta.paths,
                    });
                },
            });
            return () => connection.close();
        },
        computeRunnersSubscribe(listener) {
            const follow = new AbortController();
            void (async () => {
                for await (const input of deps.connection.sync.follow({
                    signal: follow.signal,
                    events: ["runners.updated"],
                })) {
                    if (
                        input.kind === "update"
                            ? input.update.kind === "event"
                            : input.kind !== "error"
                    )
                        listener();
                }
            })();
            return () => follow.abort();
        },
        workspaceFileBytesRead: (groupId, path, signal, contextAgent) => {
            // Happy Cloud's files are on its own server, not the desktop host's.
            const cloud = cloudFilesAt(groupId, contextAgent);
            return cloud === undefined
                ? deps.hostServices.workspaceFileBytesRead(groupId, path, signal)
                : happyAgentCloudFileBytesRead(deps.client, cloud, path, signal);
        },
        workspaceFileDownloadUrl: async (groupId, path, contextAgent) => {
            const cloud = cloudFilesAt(groupId, contextAgent);
            if (cloud === undefined)
                return (await deps.hostServices.workspaceFileBytesRead(groupId, path)).url;
            if (cloud === null) throw new UserError(t().desktop.files.noComputer);
            return deps.client.agentFileDownloadUrl(cloud.agentId, cloudFileQuery(cloud, path));
        },
        fileLinkWorkspaceResolve: (target) =>
            happyAgentFileLinkWorkspaceResolve(
                deps.client,
                target,
                deps.connection.happyCloud ? deps.connection.conversationIdOf : undefined,
            ),
        htmlPreviewOpen: (groupId, path) => deps.hostServices.htmlPreviewOpen(groupId, path),
        workspaceFileWrite: async (groupId, path, content, expectedHash) => {
            if (deps.connection.happyCloud) throw new UserError(t().desktop.files.cloudCantSave);
            const written = await deps.client.writeFile(groupId, {
                path,
                content: happyAgentTextEncodeBase64(content),
                expectedHash,
            });
            return { hash: written.hash };
        },
        attachmentSourcePath: (file) => deps.hostServices.attachmentSourcePath(file),
        pastedFilesMissing: async (pasted) =>
            (await deps.hostServices.pastedFilesMissing?.(pasted)) ?? [],
        attachmentSourceReachable: (groupId, sourcePath) =>
            attachmentPlacement.attachmentSourceReachable(groupId, sourcePath),
        attachmentWrite: (groupId, name, content) =>
            attachmentPlacement.attachmentWrite(groupId, name, content),
        ...(attachmentPlacement.attachmentUpload
            ? { attachmentUpload: attachmentPlacement.attachmentUpload }
            : {}),
        ...(attachmentPlacement.attachmentDownload
            ? { attachmentDownload: attachmentPlacement.attachmentDownload }
            : {}),
        async projectAdd(path) {
            // Registration is the daemon's own decision, so it goes directly
            // through the connection actions: the daemon validates the folder,
            // names the project, and is idempotent by canonical path. A
            // connection without project actions cannot ask, and says so rather
            // than pretending the folder was added.
            try {
                const project = await deps.connection.projects.add(path);
                return project.id as HappyAgentProjectId;
            } catch (error) {
                throw happyAgentProjectAddError(error, path);
            }
        },
        openInTargetsRead: () => deps.hostServices.openInTargetsRead(),
        openIn: (groupId, target) => deps.hostServices.openIn(groupId, target),
        fileReveal: (groupId, path) => deps.hostServices.fileReveal(groupId, path),
        sessionList() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!sessionListStore) {
                sessionListStore = happyAgentSessionListStoreCreate({
                    client: deps.client,
                    catalogSource: deps.catalogSource,
                    connectActions: deps.connection,
                    connectMutationSubscribe: deps.connectMutationSubscribe,
                    output: deps.sessionListOutput,
                    surfaceChatGroups: surfaceChatGroups.groups,
                    automatonGroups: {
                        has: (groupId) =>
                            automataOf()
                                ?.list()
                                .get()
                                .automata.some((automaton) => automaton.agentId === groupId) ===
                            true,
                        subscribe: (listener) =>
                            automataOf()?.list().subscribe(listener) ?? (() => undefined),
                    },
                    agentsRead: () => agentTitles?.get(),
                    // A Happy Cloud task's and subtask's window each keep the
                    // reader's own layout, on this machine alone.
                    ...(deps.connection.happyCloud ? { taskLayouts: memory } : {}),
                    taskCreating: (taskId, made) =>
                        workspace.sidebarLayout()?.itemCreating(`task:${taskId}`, made),
                });
            }
            return sessionListStore;
        },
        artifacts() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            artifacts ??= happyAgentArtifactsCreate({
                client: deps.client,
                sync: deps.connection.sync,
                icons: () => (disposed ? undefined : workspace.entityAvatars()),
                pictureCrop: () => (disposed ? undefined : workspace.pictureCrop()),
                historyArtifacts: deps.connection.historyArtifacts,
                ...(deps.artifactDocumentInline
                    ? { documentInline: deps.artifactDocumentInline }
                    : {}),
                ...(deps.hostServices.artifactSiteOpen
                    ? {
                          siteOpen: deps.hostServices.artifactSiteOpen.bind(deps.hostServices),
                      }
                    : {}),
                artifactShown: (artifactId) => {
                    if (disposed) return;
                    feedOf().subjectSeen({ type: "artifact", id: artifactId });
                    memory.recentTabRemember({ type: "artifact", artifactId });
                },
                artifactOpened: (artifactId) => {
                    if (disposed) return;
                    // Opened, wherever it shows, it is a visit. Shown again by a restarted
                    // window it is not: that would bring back a row taken out of the sidebar.
                    workspace.sidebarLayout()?.itemVisited(`artifact:${artifactId}`);
                },
                // Memory, and an app's consent to change it, is Happy Cloud's.
                ...(deps.cloudRequest
                    ? {
                          memoryAccess: happyAgentArtifactMemoryAccessClientCreate(
                              deps.cloudRequest,
                          ),
                      }
                    : {}),
                team: () => deps.connection.team(),
            });
            return artifacts;
        },
        feed() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return feedOf();
        },
        activities() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return activitiesOf();
        },
        widgets() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return widgetsOf();
        },
        stickers() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return stickersOf();
        },
        teamMemory() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return teamMemoryOf();
        },
        previews() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return previewsOf();
        },
        automata() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return automataOf();
        },
        conversationReads() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            return (conversationReads ??= conversationReadsStoreCreate({
                request,
                sync: deps.connection.sync,
            }));
        },
        viewers() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return (viewers ??= happyAgentViewersCreate({
                client: deps.client,
                sync: deps.connection.sync,
                team: () => deps.connection.team(),
                ...(deps.viewersActivity ? { activity: deps.viewersActivity } : {}),
                ...(deps.viewersDeviceKind ? { deviceKind: deps.viewersDeviceKind } : {}),
                ...(deps.viewersDeviceId ? { deviceId: deps.viewersDeviceId } : {}),
                // Who views something is kept as long as the thing itself is:
                // a chat while its store is in the recent-chat cache above, so
                // going back to a chat shows its header as it was left, and a
                // Surface, a Space or an automaton for the life of the
                // connection, as their own stores are.
                kept: (target) =>
                    target.type === "surface" ||
                    target.type === "vault" ||
                    target.type === "channel" ||
                    target.type === "space" ||
                    target.type === "automaton" ||
                    chats.has(target.id as HappyAgentSessionId),
                // A Space or an automaton on screen, however it was opened, is
                // a share of it seen: the sidebar stops calling it new, if it
                // is drawn at all, and tells the server.
                shown: (target) => {
                    if (target.type === "space" || target.type === "automaton")
                        sidebarLayoutStore?.itemSeen(`${target.type}:${target.id}`);
                },
            }));
        },
        teammates: () => deps.connection.teammates(),
        mentionSources() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return (mentionSources ??= {
                get: () => ({
                    teammates: deps.connection.teammates(),
                    list: workspace.sessionList().get(),
                    automata: automataOf()?.list().get().automata ?? [],
                    artifacts: workspace.artifacts().search().get().artifacts,
                    spaces: workspace.spaces()?.catalog().get().spaces ?? [],
                    catalog: workspace.surfaces().catalog().get(),
                    computers: workspace.compute()?.get().machines ?? [],
                    repositories: workspace.repositories()?.get().repositories ?? [],
                }),
                // Each list is read and followed while a token holds it, as
                // its own screen does while shown.
                hold: (listener) => {
                    const releases = [
                        workspace.sessionList().subscribe(listener),
                        workspace.surfaces().catalog().subscribe(listener),
                        workspace.artifacts().search().subscribe(listener),
                    ];
                    const spaceCatalog = workspace.spaces()?.catalog();
                    if (spaceCatalog) releases.push(spaceCatalog.subscribe(listener));
                    const automataList = automataOf()?.list();
                    if (automataList) releases.push(automataList.subscribe(listener));
                    // Both lists are polled while held, and their stores hold more than
                    // the list, so only a list that changed answers the token again.
                    const compute = workspace.compute();
                    if (compute) {
                        let { machines } = compute.get();
                        releases.push(
                            compute.subscribe(() => {
                                const next = compute.get().machines;
                                if (next === machines) return;
                                machines = next;
                                listener();
                            }),
                        );
                    }
                    const repositoryList = workspace.repositories();
                    if (repositoryList) {
                        let { repositories } = repositoryList.get();
                        releases.push(
                            repositoryList.subscribe(() => {
                                const next = repositoryList.get().repositories;
                                if (next === repositories) return;
                                repositories = next;
                                listener();
                            }),
                        );
                    }
                    return () => {
                        for (const release of releases) release();
                    };
                },
            });
        },
        team: () => deps.connection.team(),
        surfaces() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            surfaces ??= happyAgentSurfacesCreate({
                client: deps.client,
                ...(deps.cloudRequest ? { happyCloud: true } : {}),
                sync: deps.connection.sync,
                chatFound: surfaceChatGroups.add,
                chatsShownMemory: {
                    read: () => memory.surfaceChatsShownRead(),
                    write: (surfaceIds) => memory.surfaceChatsShownWrite(surfaceIds),
                },
                expandedMemory: {
                    read: () => memory.surfacesExpandedRead(),
                    write: (surfaceIds) => memory.surfacesExpandedWrite(surfaceIds),
                },
                ...(deps.hostServices.vaultAppOpen
                    ? { vaultAppOpen: deps.hostServices.vaultAppOpen.bind(deps.hostServices) }
                    : {}),
            });
            return surfaces;
        },
        search() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return (search ??= happyAgentSearchStoreCreate({
                client: deps.client,
                ...(deps.spaceTransport ? { spaceRequest: deps.spaceTransport.request } : {}),
                sync: deps.connection.sync,
                team: () => deps.connection.team(),
                ...(deps.cloudRequest
                    ? {
                          happyCloud: true,
                          endpoint: deps.client.endpoint,
                      }
                    : {}),
            }));
        },
        toolMediaDocument() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            toolMediaDocument ??= happyAgentToolMediaDocumentStoreCreate({
                client: deps.client,
                ...(deps.artifactDocumentInline
                    ? { documentInline: deps.artifactDocumentInline }
                    : {}),
            });
            return toolMediaDocument;
        },
        agentTitles() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            agentTitles ??= happyAgentAgentTitlesStoreCreate({
                client: deps.client,
                named: () => taskArtifacts?.changed(),
            });
            return agentTitles;
        },
        ...(deps.connection.taskDirectoryHold
            ? { taskDirectoryHold: deps.connection.taskDirectoryHold }
            : {}),
        deviceBridges(groupId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const host = deps.hostServices.deviceBridges;
            // Happy Cloud serves no workspace bridge routes.
            if (!host || deps.connection.happyCloud) return undefined;
            let store = deviceBridgeStores.get(groupId);
            if (!store) {
                store = happyAgentDeviceBridgesStoreCreate({
                    client: deps.client,
                    sync: deps.connection.sync,
                    host,
                    workspaceId: groupId,
                });
                deviceBridgeStores.set(groupId, store);
            }
            return store;
        },
        deviceBridgeSupport() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!deps.hostServices.deviceBridges || deps.connection.happyCloud) return undefined;
            deviceBridgeSupport ??= happyAgentDeviceBridgeSupportStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return deviceBridgeSupport;
        },
        inbox() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const source = deps.inboxSource;
            if (!source) return undefined;
            inboxStore ??= happyAgentInboxStoreCreate({
                source,
                output: (event) => {
                    const store = inboxStore;
                    if (!store) return;
                    deps.connection.answerUserInput(event.sessionId, event.requestId, {
                        answers: event.answers,
                    });
                    store.inboxInput({ type: "itemAnswerSucceeded", itemId: event.itemId });
                },
            });
            return inboxStore;
        },
        providerUsage() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const source = deps.providerUsageSource;
            if (!source) return undefined;
            const request = deps.cloudRequest;
            providerUsageStore ??= happyAgentProviderUsageStoreCreate({
                source,
                ...(request
                    ? {
                          allowed: () =>
                              happyAgentCloudTeamUsageAllowed(
                                  request,
                                  deps.connection.sync.permissions?.(),
                              ),
                      }
                    : {}),
            });
            return providerUsageStore;
        },
        happyIntegration() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            happyIntegrationStore ??= happyAgentIntegrationStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
                mobileConnector: mobileConnectorStore(),
                guidedMobileSetup: deps.guidedMobileSetup,
            });
            return happyIntegrationStore;
        },
        mobileConnector() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return mobileConnectorStore();
        },
        cloud() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            cloudStore ??= happyAgentCloudStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
                host: deps.cloudHost,
            });
            return cloudStore;
        },
        teams() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            teamsStore ??= happyAgentTeamsStoreCreate({ client: deps.client });
            return teamsStore;
        },
        profile() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!deps.profileSource || !deps.profileActions || !deps.profilePhotoCodec)
                return undefined;
            profileStore ??= happyAgentProfileStoreCreate({
                source: deps.profileSource,
                actions: deps.profileActions,
                photoCodec: deps.profilePhotoCodec,
            });
            return profileStore;
        },
        providers() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            providersStore ??= happyAgentProvidersStoreCreate({
                client: deps.client,
                catalogChanged: (catalog) => models.catalogChanged(catalog),
                ...(deps.providerCredentials ? { credentials: deps.providerCredentials } : {}),
            });
            return providersStore;
        },
        providerSignIn() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const signIn = deps.providerSignIn;
            if (!signIn) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "providerSignIn"))
                return undefined;
            providerSignInStore ??= happyAgentProviderSignInStoreCreate({
                client: deps.client,
                api: signIn.api,
                sync: deps.connection.sync,
                daemonLocal: signIn.daemonLocal,
            });
            return providerSignInStore;
        },
        thisComputer() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!deps.thisComputerHost || !deps.cloudRequest) return undefined;
            thisComputerStore ??= happyAgentThisComputerCreate({
                host: deps.thisComputerHost,
                request: deps.cloudRequest,
                sync: deps.connection.sync,
            });
            return thisComputerStore;
        },
        cloudProviders() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return cloudProvidersStore;
        },
        cloudUsage() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            const providers = request ? workspace.cloudProviders() : undefined;
            if (!request || !providers) return undefined;
            cloudUsageStore ??= happyAgentCloudUsageStoreCreate({
                api: happyAgentCloudUsageApiCreate(request),
                providers: { get: providers.get, subscribe: providers.connectionsSubscribe },
            });
            return cloudUsageStore;
        },
        repositories() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            repositoriesStore ??= happyAgentRepositoriesStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                sync: deps.connection.sync,
            });
            return repositoriesStore;
        },
        onboardingSettings() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            onboardingSettingsStore ??= happyAgentOnboardingSettingsStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                sync: deps.connection.sync,
            });
            return onboardingSettingsStore;
        },
        homeCards() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request || !happyAgentHealthCapability(deps.connection.sync.health(), "homeCards"))
                return undefined;
            homeCardsStore ??= happyAgentHomeCardsStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                sync: deps.connection.sync,
                onReadFailure: (error) =>
                    console.warn(`Home cards were not read: ${error.message}`),
            });
            return homeCardsStore;
        },
        payments() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            const health = deps.connection.sync.health();
            if (
                !happyAgentHealthCapability(health, "payments") &&
                !happyAgentHealthCapability(health, "subscriptions")
            )
                return undefined;
            paymentsStore ??= happyAgentPaymentsStoreCreate({
                request,
                sync: deps.connection.sync,
            });
            return paymentsStore;
        },
        taskDraftsSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "taskDrafts"),
        privateTasksSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "privateTasks"),
        messageWindowSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "messageWindow"),
        reactionsSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "reactions"),
        channelRepliesSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "channelReplies"),
        channelForwardsSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "channelForwards"),
        agentMessageForwardsSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "agentMessageForwards"),
        agentRepliesSupported: () =>
            happyAgentHealthCapability(deps.connection.sync.health(), "agentReplies"),
        plugins() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "plugins"))
                return undefined;
            const request = deps.cloudRequest;
            pluginsStore ??= request
                ? happyAgentPluginsStoreCreate({
                      request,
                      endpoint: deps.client.endpoint,
                      sync: deps.connection.sync,
                  })
                : happyAgentDaemonPluginsStoreCreate({
                      client: deps.client,
                      sync: deps.connection.sync,
                  });
            return pluginsStore;
        },
        genUiActions() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "artifactSecretActions"))
                return undefined;
            const request = deps.cloudRequest;
            const results = request ? workspace.genUiActionResults() : undefined;
            genUiActions ??= request
                ? happyAgentGenUiClusterActionsCreate({
                      request,
                      ...(results ? { results } : {}),
                      inlineCardsSupported: () =>
                          happyAgentHealthCapability(
                              deps.connection.sync.health(),
                              "inlineSecretActions",
                          ),
                      computeApprovalsSupported: () =>
                          happyAgentHealthCapability(
                              deps.connection.sync.health(),
                              "computeApprovalActions",
                          ),
                  })
                : happyAgentGenUiDaemonActionsCreate({ client: deps.client });
            return genUiActions;
        },
        genUiActionResults() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "artifactActionResults"))
                return undefined;
            const plugins = workspace.plugins();
            genUiActionResults ??= happyAgentGenUiActionResultsStoreCreate({
                request,
                ...(plugins ? { plugins } : {}),
                connection: deps.connection,
            });
            return genUiActionResults;
        },
        genUiForms() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "forms"))
                return undefined;
            genUiForms ??= happyAgentGenUiFormsStoreCreate({ request });
            return genUiForms;
        },
        formRequests(preview) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            const device: HappyAgentFormsDevice = deps.formsDevice ?? {
                deviceId: "unknown",
                platform: deps.viewersDeviceKind === "web" ? "web" : "desktop",
                appVersion: "",
            };
            if (happyAgentHealthCapability(deps.connection.sync.health(), "genuiForms"))
                return (formRequests ??= happyAgentFormRequestsStoreCreate({
                    source: happyAgentFormsHttpSource({
                        request,
                        sync: deps.connection.sync,
                        device,
                    }),
                }));
            if (!preview) return undefined;
            return (formRequestsPreview ??= happyAgentFormRequestsStoreCreate({
                source: happyAgentFormRequestsFixtureSource({
                    agentIds: [],
                    answeredBy: { userId: "preview", name: "You" },
                    device,
                }),
            }));
        },
        automatonGenUiForms() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            genUiForms ??= happyAgentGenUiFormsStoreCreate({ request });
            return genUiForms;
        },
        compute() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            computeStore ??= happyAgentComputeStoreCreate({ request, sync: deps.connection.sync });
            return computeStore;
        },
        tunnels() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            tunnelsStore ??= happyAgentTunnelsStoreCreate({ request, sync: deps.connection.sync });
            return tunnelsStore;
        },
        sandboxes() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            sandboxesStore ??= happyAgentSandboxesStoreCreate({
                request,
                sync: deps.connection.sync,
            });
            return sandboxesStore;
        },
        quests() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            questsStore ??= happyAgentQuestsStoreCreate({
                configFollow,
                request: questRequestOf(request),
                sync: deps.connection.sync,
                endpoint: deps.client.endpoint,
            });
            return questsStore;
        },
        questMissions() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "questMissions"))
                return undefined;
            questMissions ??= happyAgentQuestMissionsCreate({
                request: questRequestOf(request),
                sync: deps.connection.sync,
                endpoint: deps.client.endpoint,
                viewerId: () => deps.connection.team().viewerId ?? null,
                idCreate: () => globalThis.crypto.randomUUID(),
                taskArtifacts: taskArtifactsOf(request),
                offered: {
                    get() {
                        const config = deps.connection.config();
                        // While it is read again, what it last said stands.
                        if (config) questsOn = taskContentKindsRead({ config }).includes("quest");
                        return questsOn;
                    },
                    subscribe: deps.connection.configSubscribe,
                    check: () => deps.connection.configCheck?.(),
                },
                ...(deps.connection.taskAccess
                    ? {
                          taskArtifactsHeld: deps.connection.taskAccess.artifacts,
                          agentsHeld: {
                              subtasks: deps.connection.taskAccess.subtasks,
                              titles: deps.connection.taskAccess.titles,
                              subscribe: deps.connection.taskAccess.tasksFollow,
                          },
                          // A quest is its task: what names that goes with it.
                          questLost: (questId: string) =>
                              deps.connection.taskAccess?.gone(new Set([questId])),
                      }
                    : {}),
                ...(deps.questFolds ? { folds: deps.questFolds } : {}),
            });
            return questMissions;
        },
        links() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            linksStore ??= happyAgentLinksStoreCreate({
                configFollow,
                request,
                sync: deps.connection.sync,
            });
            return linksStore;
        },
        resourceNames() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            return (resourceNamesStore ??= happyAgentResourceNamesStoreCreate({
                request,
                sync: deps.connection.sync,
            }));
        },
        taskContents: () => taskContentsHost()?.store,
        taskContentsWriter: () => taskContentsHost()?.writer,
        teamProjects() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            return (teamProjects ??= teamProjectsCreate({
                request,
                sync: deps.connection.sync,
                idCreate: () => globalThis.crypto.randomUUID(),
                viewerId: () => deps.connection.team().viewerId,
                endpoint: deps.client.endpoint,
                ...(deps.spaceTransport ? { response: deps.spaceTransport.response } : {}),
            }));
        },
        cloudDevices() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "accountDevices"))
                return undefined;
            cloudDevicesStore ??= happyCloudDevicesStoreCreate({ request });
            return cloudDevicesStore;
        },
        computerMonitor(computerId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            let store = computerMonitors.get(computerId);
            if (!store) {
                store = happyAgentComputerMonitorStoreCreate({ request, computerId });
                computerMonitors.set(computerId, store);
            }
            return store;
        },
        featureAvailability() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            return request ? featureAvailabilityOf(request).store : undefined;
        },
        cloudTeams() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            cloudTeamsStore ??= happyCloudTeamsStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                sync: deps.connection.sync,
            });
            return cloudTeamsStore;
        },
        spaces() {
            if (
                disposed ||
                !deps.spaceTransport ||
                !happyAgentHealthCapability(deps.connection.sync.health(), "spaces")
            )
                return undefined;
            return (spaces ??= happyAgentSpacesCreate(
                deps.spaceTransport,
                deps.connection.sync,
                deps.client.endpoint,
            ));
        },
        handbook() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "handbook"))
                return handbookStore;
            handbookStore ??= happyAgentHandbookStoreCreate({
                request,
                sync: deps.connection.sync,
                securityPages: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "handbookSecurity"),
            });
            return handbookStore;
        },
        pipelines() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "pipelines"))
                return undefined;
            pipelinesStore ??= pipelinesStoreCreate({
                request: pipelineRequestOf(request),
                sync: deps.connection.sync,
            });
            return pipelinesStore;
        },
        pipeline(pipelineId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "pipelines"))
                return undefined;
            let store = pipelineStores.get(pipelineId);
            if (!store) {
                store = pipelineStoreCreate({
                    pipelineId,
                    request: pipelineRequestOf(request),
                    sync: deps.connection.sync,
                });
                pipelineStores.set(pipelineId, store);
            }
            return store;
        },
        pipelineRun(runId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "pipelines"))
                return undefined;
            return pipelineRunCacheOf(request).get(runId);
        },
        pipelineRunPreload(runId) {
            if (disposed) return;
            const request = deps.cloudRequest;
            if (!request) return;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "pipelines")) return;
            pipelineRunCacheOf(request).preload(runId);
        },
        pipelineNodeLog(runId, nodeId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "pipelines"))
                return undefined;
            const key = `${runId}\n${nodeId}`;
            let store = pipelineNodeLogStores.get(key);
            if (!store) {
                store = pipelineNodeLogStoreCreate({
                    runId,
                    nodeId,
                    request: pipelineRequestOf(request),
                    sync: deps.connection.sync,
                    runEnded: () => {
                        const run = pipelineRunCache?.peek(runId)?.get().run;
                        return run !== undefined && run !== null && pipelineRunEnded(run.state);
                    },
                });
                pipelineNodeLogStores.set(key, store);
            }
            return store;
        },
        linkPreviews() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            linkPreviewsStore ??= linkPreviewsStoreCreate({
                request,
                origin: deps.client.endpoint.replace(/\/$/u, ""),
                happyPreviews: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "happyLinkPreviews"),
                reads: deps.connection.historyLinkPreviews,
                agentsNamed: () => taskArtifacts?.changed(),
            });
            return linkPreviewsStore;
        },
        dailyUsage() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const read = deps.dailyUsageRead;
            if (!read) return undefined;
            dailyUsageStore ??= happyAgentDailyUsageStoreCreate({ read });
            return dailyUsageStore;
        },
        memberActivity() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            if (!happyAgentHealthCapability(deps.connection.sync.health(), "memberActivity"))
                return undefined;
            memberActivityStore ??= happyAgentMemberActivityStoreCreate({ request });
            return memberActivityStore;
        },
        members() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const cloud = deps.cloudServer;
            if (!cloud) return undefined;
            membersStore ??= happyAgentMembersStoreCreate({
                serverName: cloud.serverName,
                request: cloud.request,
                endpoint: deps.client.endpoint,
                selfUserId: async () =>
                    deps.connection.team().viewerId ??
                    (await deps.client.getProfile()).profile.userId ??
                    null,
                serverForget: cloud.serverForget,
            });
            return membersStore;
        },
        messaging() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            return request ? messagingOf(request).store : undefined;
        },
        messagingChannel(channelId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            let store = messagingChannelStores.get(channelId);
            if (!store) {
                store = happyMessagingChannelStoreCreate({
                    channelId,
                    request,
                    endpoint: deps.client.endpoint,
                    sync: deps.connection.sync,
                    team: () => deps.connection.team(),
                    list: messagingOf(request).writer,
                    stickerGone: () => stickers?.refresh(),
                    ...(deps.messagingFileSave ? { fileSave: deps.messagingFileSave } : {}),
                    linkPreviewsRead: deps.connection.historyLinkPreviews.previewsRead,
                    // The people are the channel's own; these are the rest
                    // of what an `@` names, and the channels a `#` does.
                    mentionSources: workspace.mentionSources(),
                    channelPlaces: (query) =>
                        happyAgentChannelMentionPlaces({
                            query,
                            messaging: messagingOf(request).store.get(),
                        }),
                    channelsPublicRead: () => messagingOf(request).store.channelsPublicRead(),
                    placesSubscribe: (listener) => messagingOf(request).store.subscribe(listener),
                });
                messagingChannelStores.set(channelId, store);
            }
            return store;
        },
        messagingSide(channelId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (!deps.cloudRequest) return undefined;
            let store = messagingSideStores.get(channelId);
            if (!store) {
                store = happyMessagingSideStoreCreate();
                messagingSideStores.set(channelId, store);
            }
            return store;
        },
        pageSide(page) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            let store = pageSideStores.get(page);
            if (!store) {
                store = happyMessagingSideStoreCreate({ activity: false });
                pageSideStores.set(page, store);
            }
            return store;
        },
        userProfile(userId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            let store = userProfileStores.get(userId);
            if (!store) {
                store = happyAgentUserProfileStoreCreate({
                    userId,
                    environmentOffered: () =>
                        happyAgentHealthCapability(deps.connection.sync.health(), "userLocation"),
                    self: () => deps.connection.team().viewerId === userId,
                    request,
                    endpoint: deps.client.endpoint,
                });
                userProfileStores.set(userId, store);
            }
            return store;
        },
        checkouts(agentId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            let store = checkoutStores.get(agentId);
            if (!store) {
                store = happyAgentCheckoutsStoreCreate({
                    agentId,
                    request,
                    endpoint: deps.client.endpoint,
                    sync: deps.connection.sync,
                });
                checkoutStores.set(agentId, store);
            }
            return store;
        },
        cloudChatAccount(agentId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            let store = cloudChatAccountStores.get(agentId);
            if (!store) {
                store = happyAgentCloudChatAccountStoreCreate({
                    agentId,
                    request,
                    sync: deps.connection.sync,
                });
                cloudChatAccountStores.set(agentId, store);
            }
            return store;
        },
        taskCheckouts(agentIds) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const root = agentIds[0];
            if (root === undefined || !deps.cloudRequest) return undefined;
            const key = agentIds.join("\u0000");
            const known = taskCheckoutStores.get(root);
            if (known?.key === key) return known.store;
            const store = happyAgentTaskCheckoutsStoreCreate({
                agentIds,
                request: deps.cloudRequest,
                sync: deps.connection.sync,
                checkouts: (agentId) => workspace.checkouts(agentId),
            });
            taskCheckoutStores.set(root, { key, store });
            return store;
        },
        taskRepositories() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            taskRepositoriesStore ??= happyAgentTaskRepositoriesStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                sync: deps.connection.sync,
                taskAgent: (taskId) => deps.connection.conversationAt(taskId)?.agentId,
            });
            return taskRepositoriesStore;
        },
        taskSettings() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            taskSettingsStore ??= happyAgentTaskSettingsStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return taskSettingsStore;
        },
        messagePins(conversation) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (
                !request ||
                !happyAgentHealthCapability(deps.connection.sync.health(), "messagePins")
            )
                return undefined;
            const key =
                conversation.kind === "agent"
                    ? `agent:${conversation.agentId}`
                    : `channel:${conversation.channelId}`;
            let store = messagePinsStores.get(key);
            if (store === undefined) {
                store = happyMessagePinsStoreCreate({
                    conversation,
                    request,
                    sync: deps.connection.sync,
                    idCreate: messagePinsId,
                });
                messagePinsStores.set(key, store);
            }
            return store;
        },
        async botConversationEnsure(botId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            const answer = await request("GET", `v0/bots/${encodeURIComponent(botId)}`);
            const bot = (answer as { bot?: { agent?: { id?: unknown } } } | null)?.bot;
            return typeof bot?.agent?.id === "string" ? bot.agent.id : undefined;
        },
        activityInbox() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request || !happyAgentHealthCapability(deps.connection.sync.health(), "inbox"))
                return undefined;
            return (activityInboxStore ??= happyInboxStoreCreate({
                request,
                sync: deps.connection.sync,
                idCreate: messagePinsId,
            }));
        },
        receipts(conversation) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (
                !request ||
                !happyAgentHealthCapability(deps.connection.sync.health(), "readReceipts")
            )
                return undefined;
            const key =
                conversation.kind === "agent"
                    ? `agent:${conversation.agentId}`
                    : `channel:${conversation.channelId}`;
            let store = receiptsStores.get(key);
            if (store === undefined) {
                store = happyReceiptsStoreCreate({
                    conversation,
                    request,
                    sync: deps.connection.sync,
                });
                receiptsStores.set(key, store);
            }
            return store;
        },
        userPresence(userId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            const { sync } = deps.connection;
            const offered = () => ({
                presence: happyAgentHealthCapability(sync.health(), "presence"),
                status: happyAgentHealthCapability(sync.health(), "userStatus"),
            });
            const { presence, status } = offered();
            if (!request || (!presence && !status)) return undefined;
            let store = userPresenceStores.get(userId);
            if (store === undefined) {
                store = happyUserPresenceStoreCreate({ userId, request, sync, offered });
                userPresenceStores.set(userId, store);
            }
            return store;
        },
        ownStatus() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            const { sync } = deps.connection;
            if (!request || !happyAgentHealthCapability(sync.health(), "userStatus"))
                return undefined;
            ownStatusStore ??= happyOwnStatusStoreCreate({ request, sync });
            return ownStatusStore;
        },
        locationSharing() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const { sync } = deps.connection;
            if (!happyAgentHealthCapability(sync.health(), "userLocation")) return undefined;
            locationSharingStore ??= happyLocationSharingStoreCreate({ client: deps.client, sync });
            return locationSharingStore;
        },
        deviceLocation() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const host = deps.deviceLocation;
            if (!host || !happyAgentHealthCapability(deps.connection.sync.health(), "userLocation"))
                return undefined;
            return deviceLocationOf(host);
        },
        deviceLocationFollow() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            if (deps.deviceLocation) deviceLocationOf(deps.deviceLocation);
        },
        typing(conversation) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request || !happyAgentHealthCapability(deps.connection.sync.health(), "typing"))
                return undefined;
            const key =
                conversation.kind === "agent"
                    ? `agent:${conversation.agentId}`
                    : `channel:${conversation.channelId}`;
            let store = typingStores.get(key);
            if (store === undefined) {
                store = happyTypingStoreCreate({
                    conversation,
                    request,
                    sync: deps.connection.sync,
                });
                typingStores.set(key, store);
            }
            return store;
        },
        sidebarSettings() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            sidebarSettingsStore ??= happyAgentSidebarSettingsStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return sidebarSettingsStore;
        },
        sidebarLayout() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (
                !request ||
                !happyAgentHealthCapability(deps.connection.sync.health(), "sidebarLayout")
            )
                return undefined;
            sidebarLayoutStore ??= happyAgentSidebarLayoutStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                sync: deps.connection.sync,
                idCreate: () => globalThis.crypto.randomUUID(),
                splitsOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "sidebarSplits"),
                foldersOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "sidebarFolders"),
                folderSharesOffered: () =>
                    happyAgentHealthCapability(
                        deps.connection.sync.health(),
                        "sidebarFolderShares",
                    ),
                folderAvatarsOffered: () =>
                    happyAgentHealthCapability(
                        deps.connection.sync.health(),
                        "sidebarFolderAvatars",
                    ),
            });
            return sidebarLayoutStore;
        },
        sidebarLayoutOffered() {
            const health = deps.connection.sync.health();
            if (!health) return undefined;
            return (
                deps.cloudRequest !== undefined &&
                happyAgentHealthCapability(health, "sidebarLayout")
            );
        },
        shares() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            sharesStore ??= happyAgentSharesStoreCreate({
                // A Happy Cloud server's links go into its web app; elsewhere, a share link.
                linkFormat: (shared, as) => {
                    const url = happyAgentVaultUrlShared(shared);
                    const cloud = deps.cloudServer;
                    if (cloud !== undefined)
                        return happyCloudWebLinkFormat(happyCloudWebOrigin(cloud.serverName), url);
                    const instanceId = deps.connection.sync.health()?.instanceId;
                    return instanceId === undefined
                        ? undefined
                        : happyShareLinkFormat(happyExternalLinkFormat(instanceId, url), as);
                },
                chatsRead: () => {
                    const list = sessionListStore?.get();
                    const channels = request && messagingOf(request);
                    channels?.writer.previewsRead?.();
                    const { viewerId } = deps.connection.team();
                    return happyAgentShareChats({
                        ...(channels ? { messaging: channels.store.get() } : {}),
                        ...(sidebarLayoutStore ? { layout: sidebarLayoutStore.get() } : {}),
                        bots: list?.bots ?? [],
                        tasks: list?.tasks ?? [],
                        automata: automataOf()?.list().get().automata ?? [],
                        ...(viewerId === undefined ? {} : { viewerId }),
                    });
                },
                agentsForward: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "agentForwards"),
                ...(request === undefined
                    ? {}
                    : { dmOpen: (userIds) => messagingOf(request).store.dmOpen(userIds) }),
            });
            return sharesStore;
        },
        peopleShare() {
            const request = deps.cloudRequest;
            if (disposed || !request) return undefined;
            peopleShareStore ??= happyAgentPeopleShareStoreCreate({
                request,
                sync: deps.connection.sync,
                idCreate: () => globalThis.crypto.randomUUID(),
                peopleOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "sharePeople"),
                documentsOffered: () =>
                    happyAgentHealthCapability(
                        deps.connection.sync.health(),
                        "privateDocumentShares",
                    ),
                viewerId: () => deps.connection.team().viewerId,
            });
            return peopleShareStore;
        },
        entityAvatars() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (
                !request ||
                !happyAgentHealthCapability(deps.connection.sync.health(), "entityAvatars")
            )
                return undefined;
            entityAvatarsStore ??= happyAgentEntityAvatarsStoreCreate({
                request,
                endpoint: deps.client.endpoint,
                ...(deps.profilePhotoCodec ? { codec: deps.profilePhotoCodec } : {}),
                iconsOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "entityIcons"),
                picturesOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "entityPictures"),
                artOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "entityArt"),
                emojiOffered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "entityEmoji"),
                everywhereOffered: () =>
                    happyAgentHealthCapability(
                        deps.connection.sync.health(),
                        "entityAvatarsEverywhere",
                    ),
                client: deps.client,
                connectActions: deps.connection,
            });
            return entityAvatarsStore;
        },
        agentSettings() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            agentSettingsStore ??= happyAgentAgentSettingsStoreCreate({
                request: deps.cloudRequest,
                sync: deps.connection.sync,
                idCreate: () => globalThis.crypto.randomUUID(),
                offered: () =>
                    happyAgentHealthCapability(deps.connection.sync.health(), "agentSettings"),
                subjects: happyAgentAgentSettingsSubjectsCreate({
                    list: () => workspace.sessionList(),
                    automata: () => automataOf()?.list(),
                }),
            });
            return agentSettingsStore;
        },
        pictureCrop() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const codec = deps.profilePhotoCodec;
            if (!codec) return undefined;
            pictureCropStore ??= happyAgentPictureCropStoreCreate({
                codec,
                output: ({ target, image }) => {
                    if (disposed) return;
                    switch (target.kind) {
                        case "entity":
                            workspace.entityAvatars()?.avatarChoose(target.target, image);
                            return;
                        case "bot":
                            void workspace.sessionList().botPictureChoose(target.botId, image);
                            return;
                        case "team":
                            workspace.cloudTeams()?.teamImageUpload(image);
                            return;
                    }
                },
            });
            return pictureCropStore;
        },
        surfaceSettings() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            surfaceSettingsStore ??= happyAgentSurfaceSettingsStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return surfaceSettingsStore;
        },
        voiceSettings() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            voiceSettingsStore ??= happyAgentVoiceSettingsStoreCreate({ client: deps.client });
            return voiceSettingsStore;
        },
        instructions() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            instructionsStore ??= happyAgentInstructionsStoreCreate({
                client: deps.client,
                ...(deps.cloudRequest
                    ? { access: happyAgentPolicyAccessRead(deps.cloudRequest) }
                    : {}),
            });
            return instructionsStore;
        },
        securityPolicy() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            securityPolicyStore ??= happyAgentSecurityPolicyStoreCreate({
                client: deps.client,
                ...(deps.cloudRequest
                    ? { access: happyAgentPolicyAccessRead(deps.cloudRequest) }
                    : {}),
            });
            return securityPolicyStore;
        },
        secrets() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            secretsStore ??= happyAgentSecretsStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return secretsStore;
        },
        clusterSecrets() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            clusterSecretsStore ??= happyAgentClusterSecretsStoreCreate({
                client: deps.client,
                request,
                sync: deps.connection.sync,
            });
            return clusterSecretsStore;
        },
        policies() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            const request = deps.cloudRequest;
            if (!request) return undefined;
            policiesStore ??= happyAgentPoliciesStoreCreate({
                request,
                sync: deps.connection.sync,
            });
            return policiesStore;
        },
        globalSkills() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            globalSkillsStore ??= happyAgentGlobalSkillsStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return globalSkillsStore;
        },
        skills() {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            skillsStore ??= happyAgentSkillsStoreCreate({
                client: deps.client,
                sync: deps.connection.sync,
            });
            return skillsStore;
        },
        async chat(sessionId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            let binding = chats.get(sessionId);
            admitChat(sessionId);
            if (!binding) {
                const storePromise = models.load().then((loaded) => {
                    // The catalog may have moved on since this load answered.
                    const latest = models.get();
                    const chatDeps: HappyAgentChatDeps = {
                        initialExpandedMessageIds: expandedMessages.get(sessionId),
                        catalog: latest.type === "ready" ? latest.catalog : loaded.catalog,
                        catalogFollow,
                        transcriptConnect: deps.transcriptConnect,
                        connectActions: deps.connection,
                        stickerGone: () => stickers?.refresh(),
                        connectMutationSubscribe: deps.connectMutationSubscribe,
                        selectionUsed: (selection) => models.selectionUsed(selection),
                        providerPicked: (providerId) => models.providerPicked(providerId),
                        selectionPicked: (selection) => models.selectionPicked(selection),
                        modelSelect: (current, input) => models.modelSelect(current, input),
                        effortRemembered: (providerId, modelId) =>
                            models.effortRemembered(providerId, modelId),
                        // Health is heard while the connection is admitted, before
                        // any transcript it carries, so every projection can read it.
                        daemonProtocol: () => deps.connection.sync.health()?.version.protocol,
                        // A conversation is opened through the workspace that
                        // already lists everything, so the list is there to
                        // name whoever writes into it.
                        agentIdentities: (agentIdentities ??= happyAgentAgentIdentitySourceCreate({
                            client: deps.client,
                            list: workspace.sessionList(),
                            ...(automataOf() ? { automata: automataOf()!.list() } : {}),
                        })),
                        messageWho: (use) => {
                            const request = deps.cloudRequest;
                            const team =
                                request === undefined
                                    ? undefined
                                    : messagingOf(request).store.get();
                            const agentOf =
                                use === "forward"
                                    ? happyAgentForwardedAgent
                                    : happyAgentRepliedAgent;
                            return {
                                ...(team?.viewerId === undefined
                                    ? {}
                                    : { viewerId: team.viewerId }),
                                userName: (userId) => team?.people.get(userId)?.name,
                                agent: (agentId) =>
                                    agentOf(
                                        agentId,
                                        workspace.sessionList().get(),
                                        automataOf()?.list().get(),
                                        team?.viewerId,
                                    ),
                            };
                        },
                        output: deps.chatOutput
                            ? (event) => deps.chatOutput?.(sessionId, event)
                            : undefined,
                        transcriptDisplay: automataTranscriptDisplay(sessionId),
                        links: workspace.links(),
                    };
                    const store = happyAgentChatStoreCreate(sessionId, chatDeps);
                    const current = chats.get(sessionId);
                    if (current) {
                        current.store = store;
                        chatActivate(current);
                    }
                    return store;
                });
                binding = {
                    count: 0,
                    storePromise,
                    archived: false,
                    lastUsedOrder: 0,
                    restoring: false,
                };
                chats.set(sessionId, binding);
            }
            binding.count += 1;
            binding.lastUsedOrder = ++chatUseOrder;
            chatActivate(binding);
            let store: HappyAgentChatStore;
            try {
                store = await binding.storePromise;
            } catch (error) {
                const current = chats.get(sessionId);
                if (current === binding) chats.delete(sessionId);
                throw error;
            }
            evictReleasedChats(sessionId);
            let released = false;
            return {
                store,
                [Symbol.dispose]() {
                    if (released) return;
                    released = true;
                    const current = chats.get(sessionId);
                    if (!current) return;
                    current.count -= 1;
                    if (current.count <= 0) {
                        current.count = 0;
                        chatDeactivate(current);
                        evictReleasedChats(sessionId);
                    }
                },
            };
        },
        toolDetailsRead(sessionId, messageId, toolCallId) {
            if (!disposed) deps.connection.toolDetailsRead?.(sessionId, messageId, toolCallId);
        },
        processCommandsRead(sessionId) {
            if (!disposed) deps.connection.processCommandsRead?.(sessionId);
        },
        chatPrefetch(sessionId) {
            if (disposed || chats.get(sessionId)?.count) return;
            deps.transcriptPrefetch?.(sessionId);
        },
        sidebarRowsUpdate(rows) {
            if (disposed) return;
            deps.connection.sidebarRowsUpdate(rows);
        },
        chatArchive(sessionId) {
            const binding = chats.get(sessionId);
            if (!binding) return;
            binding.archived = true;
            binding.restoring = false;
            chatDeactivate(binding);
        },
        chatRestore(sessionId) {
            const binding = chats.get(sessionId);
            if (!binding) return;
            binding.archived = false;
            binding.restoring = true;
            chatActivate(binding);
        },
        terminalOpen(sessionId) {
            if (disposed) throw new Error("The Happy Agent client is disposed.");
            return happyAgentTerminalOpen(
                {
                    client: deps.client,
                    hostServices: deps.hostServices,
                    colorScheme: deps.terminalColorScheme(),
                    // Happy Cloud serves no terminal routes: with no driver the tab says so
                    // and asks nothing of the host.
                    ...(deps.terminalDriverCreate && !deps.connection.happyCloud
                        ? { driverCreate: deps.terminalDriverCreate }
                        : {}),
                },
                sessionId,
            );
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            models[Symbol.dispose]();
            conversationReads?.[Symbol.dispose]();
            conversationReads = undefined;
            sessionListStore?.[Symbol.dispose]();
            sessionListStore = undefined;
            inboxStore?.[Symbol.dispose]();
            inboxStore = undefined;
            providerUsageStore?.[Symbol.dispose]();
            providerUsageStore = undefined;
            happyIntegrationStore?.[Symbol.dispose]();
            ownMobileConnectorStore?.[Symbol.dispose]();
            ownMobileConnectorStore = undefined;
            cloudStore?.[Symbol.dispose]();
            teamsStore?.[Symbol.dispose]();
            happyIntegrationStore = undefined;
            cloudStore = undefined;
            teamsStore = undefined;
            profileStore?.[Symbol.dispose]();
            profileStore = undefined;
            providersStore?.[Symbol.dispose]();
            providersStore = undefined;
            providerSignInStore?.[Symbol.dispose]();
            providerSignInStore = undefined;
            thisComputerStore?.[Symbol.dispose]();
            thisComputerStore = undefined;
            cloudUsageStore?.[Symbol.dispose]();
            cloudUsageStore = undefined;
            cloudProvidersStore?.[Symbol.dispose]();
            repositoriesStore?.[Symbol.dispose]();
            repositoriesStore = undefined;
            onboardingSettingsStore?.[Symbol.dispose]();
            onboardingSettingsStore = undefined;
            homeCardsStore?.[Symbol.dispose]();
            homeCardsStore = undefined;
            paymentsStore?.[Symbol.dispose]();
            paymentsStore = undefined;
            genUiActionResults?.[Symbol.dispose]();
            genUiForms?.[Symbol.dispose]();
            formRequests?.[Symbol.dispose]();
            formRequestsPreview?.[Symbol.dispose]();
            genUiActionResults = undefined;
            pluginsStore?.[Symbol.dispose]();
            pluginsStore = undefined;
            computeStore?.[Symbol.dispose]();
            computeStore = undefined;
            tunnelsStore?.[Symbol.dispose]();
            tunnelsStore = undefined;
            sandboxesStore?.[Symbol.dispose]();
            sandboxesStore = undefined;
            questsStore?.[Symbol.dispose]();
            questsStore = undefined;
            questMissions?.[Symbol.dispose]();
            questMissions = undefined;
            taskAccessStop?.();
            activityReturnStop?.();
            taskArtifacts?.[Symbol.dispose]();
            questRequests?.[Symbol.dispose]();
            linksStore?.[Symbol.dispose]();
            linksStore = undefined;
            teamProjects?.[Symbol.dispose]();
            teamProjects = undefined;
            taskContents?.store[Symbol.dispose]();
            taskContents = undefined;
            cloudDevicesStore?.[Symbol.dispose]();
            cloudDevicesStore = undefined;
            for (const store of computerMonitors.values()) store[Symbol.dispose]();
            computerMonitors.clear();
            featureAvailability?.store[Symbol.dispose]();
            featureAvailability = undefined;
            pipelineRequest = undefined;
            cloudTeamsStore?.[Symbol.dispose]();
            cloudTeamsStore = undefined;
            spaces?.[Symbol.dispose]();
            spaces = undefined;
            handbookStore?.[Symbol.dispose]();
            activities?.[Symbol.dispose]();
            widgets?.[Symbol.dispose]();
            stickers?.[Symbol.dispose]();
            teamMemory?.[Symbol.dispose]();
            teamMemory = undefined;
            previews?.[Symbol.dispose]();
            automata?.[Symbol.dispose]();
            handbookStore = undefined;
            pipelinesStore?.[Symbol.dispose]();
            pipelinesStore = undefined;
            for (const store of pipelineStores.values()) store[Symbol.dispose]();
            pipelineStores.clear();
            pipelineRunCache?.[Symbol.dispose]();
            pipelineRunCache = undefined;
            for (const store of pipelineNodeLogStores.values()) store[Symbol.dispose]();
            pipelineNodeLogStores.clear();
            linkPreviewsStore?.[Symbol.dispose]();
            linkPreviewsStore = undefined;
            dailyUsageStore?.[Symbol.dispose]();
            dailyUsageStore = undefined;
            membersStore?.[Symbol.dispose]();
            membersStore = undefined;
            memberActivityStore?.[Symbol.dispose]();
            memberActivityStore = undefined;
            messaging?.store[Symbol.dispose]();
            messaging = undefined;
            for (const store of messagingChannelStores.values()) store[Symbol.dispose]();
            messagingChannelStores.clear();
            for (const store of messagingSideStores.values()) store[Symbol.dispose]();
            messagingSideStores.clear();
            for (const store of pageSideStores.values()) store[Symbol.dispose]();
            pageSideStores.clear();
            for (const store of userProfileStores.values()) store[Symbol.dispose]();
            userProfileStores.clear();
            for (const store of checkoutStores.values()) store[Symbol.dispose]();
            checkoutStores.clear();
            for (const store of cloudChatAccountStores.values()) store[Symbol.dispose]();
            cloudChatAccountStores.clear();
            for (const { store } of taskCheckoutStores.values()) store[Symbol.dispose]();
            taskCheckoutStores.clear();
            taskRepositoriesStore?.[Symbol.dispose]();
            taskRepositoriesStore = undefined;
            voiceSettingsStore?.[Symbol.dispose]();
            voiceSettingsStore = undefined;
            taskSettingsStore?.[Symbol.dispose]();
            taskSettingsStore = undefined;
            sidebarSettingsStore?.[Symbol.dispose]();
            sidebarSettingsStore = undefined;
            sidebarLayoutStore?.[Symbol.dispose]();
            sidebarLayoutStore = undefined;
            sharesStore?.[Symbol.dispose]();
            sharesStore = undefined;
            peopleShareStore?.[Symbol.dispose]();
            peopleShareStore = undefined;
            entityAvatarsStore?.[Symbol.dispose]();
            entityAvatarsStore = undefined;
            agentSettingsStore?.[Symbol.dispose]();
            agentSettingsStore = undefined;
            pictureCropStore?.[Symbol.dispose]();
            pictureCropStore = undefined;
            for (const store of messagePinsStores.values()) store[Symbol.dispose]();
            messagePinsStores.clear();
            for (const store of receiptsStores.values()) store[Symbol.dispose]();
            receiptsStores.clear();
            for (const store of typingStores.values()) store[Symbol.dispose]();
            typingStores.clear();
            for (const store of userPresenceStores.values()) store[Symbol.dispose]();
            userPresenceStores.clear();
            ownStatusStore?.[Symbol.dispose]();
            locationSharingStore?.[Symbol.dispose]();
            deviceLocationStore?.[Symbol.dispose]();
            activityInboxStore?.[Symbol.dispose]();
            activityInboxStore = undefined;
            surfaceSettingsStore?.[Symbol.dispose]();
            surfaceSettingsStore = undefined;
            instructionsStore?.[Symbol.dispose]();
            instructionsStore = undefined;
            securityPolicyStore?.[Symbol.dispose]();
            securityPolicyStore = undefined;
            secretsStore?.[Symbol.dispose]();
            secretsStore = undefined;
            clusterSecretsStore?.[Symbol.dispose]();
            clusterSecretsStore = undefined;
            policiesStore?.[Symbol.dispose]();
            policiesStore = undefined;
            globalSkillsStore?.[Symbol.dispose]();
            globalSkillsStore = undefined;
            skillsStore?.[Symbol.dispose]();
            skillsStore = undefined;
            artifacts?.[Symbol.dispose]();
            toolMediaDocument?.[Symbol.dispose]();
            agentTitles?.[Symbol.dispose]();
            agentTitles = undefined;
            resourceNamesStore?.[Symbol.dispose]();
            resourceNamesStore = undefined;
            for (const store of deviceBridgeStores.values()) store[Symbol.dispose]();
            deviceBridgeStores.clear();
            deviceBridgeSupport?.[Symbol.dispose]();
            deviceBridgeSupport = undefined;
            artifacts = undefined;
            feed?.[Symbol.dispose]();
            feed = undefined;
            surfaces?.[Symbol.dispose]();
            search?.[Symbol.dispose]();
            surfaces = undefined;
            viewers?.[Symbol.dispose]();
            viewers = undefined;
            deps.catalogSource[Symbol.dispose]();
            for (const binding of chats.values()) {
                chatDeactivate(binding);
                binding.store?.[Symbol.dispose]();
            }
            chats.clear();
            expandedMessages.clear();
        },
    };
    return workspace;
}
