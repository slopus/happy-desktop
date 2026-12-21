import { formatDate, t } from "happy-desktop-i18n";
import {
    happyAgentFormsPending,
    type ConversationAttachment,
    type ConversationMediaItem,
    type HappyAgentContextGauge,
    happyMessagingChannelTitle,
    happyMessagingStoreNoop,
    happyNetworkExplain,
    type HappyMessagingChannelId,
    type HappyMessagingChannelItem,
    type HappyMessagingChannelStore,
    type HappyMessagingFile,
    type HappyMessagingFileDigest,
    type HappyMessagingSettingsView,
    type HappyMessagingSideStore,
    type HappyMessagingSideTabId,
    type HappyMessagingSnapshot,
    type HappyMessagingStore,
    type HappyMessagingPerson,
    type HappyAgentUserProfileStore,
    type HappyAgentUserProfileTask,
    type HappyAgentSidebarSettingsSnapshot,
    type HappyMessagePinsSnapshot,
    type HappyAgentConversationReadsSnapshot,
    type HappyInboxConversation,
    type HappyInboxEntry,
    happyAgentSidebarLayoutStoreNone,
    type HappyAgentSidebarItemKey,
    type HappyAgentShareItem,
    type HappyAgentSidebarShared,
    type HappyAgentSidebarLayoutStore,
    type HappyAgentPreviewId,
    type HappyAgentPreviewsAgentSnapshot,
} from "happy-desktop-state";
import {
    HappyMessagingDialogs,
    HappyMessagingPane,
    HappyMessagingView,
    messagingMenuItems,
    messagingMenuSelect,
    messagingSectionMenuShown,
    messagingRowId,
    messagingSections,
} from "./views/HappyMessagingView";
import { AppHappyCallButton, AppHappyCallStatus, AppHappyCallVoice } from "./calls/AppHappyCalls";
import { callMediaOpenCreate, type CallMicrophoneAccess } from "./calls/callMedia";
import { callRecordingPlayerOpen } from "./calls/callRecordingPlayer";
import {
    createContext,
    Fragment,
    use,
    useCallback,
    useMemo,
    useRef,
    useSyncExternalStore,
    type ReactNode,
} from "react";
import type { ConversationSummary } from "happy-desktop-state";
import {
    conversationGenUiHostCreate,
    GEN_UI_BILLING_SETTINGS_PAGE,
    genUiSettingsPageOpen,
} from "./conversationGenUiHost";
import { LinkPreviewsContext, useLinkPreviews, type LinkPreviewsHost } from "./linkPreviews";
import {
    FileDownloadContext,
    FileRevealContext,
    LinkCopyContext,
    MessageSettingsLinksContext,
    messageFileLinkFromHref,
    messageReferenceFromHref,
    type MessageSettingsLinks,
    type GenUiMessageForms,
    type MessageHandbookPages,
    type MessageReferences,
    type HappyAgentVersionsComponent,
    PersonOpenContext,
    GenUiFormTray,
    HappyAgentWidgetCard,
    happyAgentWidgetActions,
} from "happy-desktop-ui";
import { AppWidgetsContext, useConversationWidgets, type AppWidgetsHost } from "./widgetsContext";
import { HappyAgentWidgetsSurface } from "./views/HappyAgentWidgetsSurface";
import { HappyAgentMemorySurface } from "./views/HappyAgentMemorySurface";
import { AppHandbookTab } from "./views/AppHandbookTab";
import {
    happyAgentComputeStoreNoop,
    happyAgentPluginsStoreNone,
    happyAgentThisComputerIdOf,
    type HappyAgentThisComputerSnapshot,
    type HappyAgentThisComputerStore,
    happyAgentPoliciesStoreNoop,
    happyAgentRepositoriesStoreNoop,
    type HappyAgentComputeStore,
    type HappyAgentPluginsStore,
    type HappyAgentPoliciesStore,
    type HappyAgentRepositoriesStore,
    happyAgentWorkspacePlaceStoreCreate,
    type HappyAgentPeekTarget,
    type HappyAgentWorkspacePlaceStore,
    conversationEditsFileChanges,
    conversationEditsFileDiff,
    gptLiveStoreNoop,
    happyAgentAgentTitleOfWorkspace,
    happyAgentBotSubtasks,
    happyAgentSubtaskTree,
    happyExternalLinkFormat,
    happyShareLinkFormat,
    happyCloudWebLinkFormat,
    happyMessageLinkFormat,
    type ConversationMessageEntry,
    isHappyUrl,
    happyAgentComputerMonitorLinkParse,
    happyAgentClockStoreCreate,
    happyAgentSidebarTree,
    happyAgentTabsOrdered,
    HAPPY_AGENT_TASK_LAYOUT_DEFAULT_SIZE,
    happyAgentLayoutOwnerEntry,
    happyAgentTaskLayoutFilePathValid,
    happyAgentTaskLayoutSideCollapsedSet,
    happyAgentTaskLayoutSizeSet,
    happyAgentTaskLayoutTabClose,
    happyAgentTaskLayoutTabMove,
    happyAgentTaskLayoutTabOpen,
    happyAgentTaskLayoutTabSelect,
    type HappyAgentTaskLayout,
    type HappyAgentTaskLayoutTab,
    type HappyAgentTaskLayoutTabId,
    type HappyAgentTaskLayoutTabOpen,
    type ConversationFileDiff,
    type GptLiveVoiceFocus,
    type HappyAgentSidebarProject,
    type HappyShareLinkRole,
    happyAgentGenUiElementStates,
    happyAgentGenUiFormKey,
    HAPPY_AGENT_GEN_UI_FORM_EMPTY,
    type HappyAgentGenUiActionResultsStore,
    type HappyAgentGenUiSource,
} from "happy-desktop-state";
import { AppGptLiveCallBar, AppGptLivePhone } from "./gptLive/AppGptLivePhone";
import { artifactBesideOpen } from "./artifactOpen";
import { activityIsRoot } from "./activityPresentation";
import {
    artifactLiveRendererCreate,
    conversationInlinePagesCreate,
    genUiInlineHostCreate,
    genUiSecretHostsCreate,
    inlineArtifactsStoreNoop,
} from "./conversationInlinePages";
import {
    ARTIFACT_READING,
    artifactTitlesStoreNoop,
    messageReferenceEntities,
    messageReferenceSurfaceNames,
    messageReferenceHandbookPages,
    messageReferencesCreate,
    type MessageReferenceEntities,
    type MessageReferenceSurfaces,
} from "./messageReferences";
import type {
    HappyAgentGitChangedFile,
    AppearanceStore,
    CommandPaletteStore,
    HappyAgentArtifactAuthor,
    HappyAgentArtifactCatalogStore,
    HappyAgentArtifactChatContext,
    HappyAgentArtifactCreationSnapshot,
    HappyAgentArtifactPeopleStore,
    HappyAgentArtifactId,
    HappyAgentArtifactLive,
    HappyAgentArtifactPlaces,
    HappyAgentArtifacts,
    HappyAgentArtifactViewerSnapshot,
    HappyAgentCheckout,
    HappyAgentCheckoutsSnapshot,
    HappyAgentCheckoutsStore,
    HappyAgentArtifactTitlesSnapshot,
    HappyAgentAgentTitlesSnapshot,
    HappyAgentArchiveStatus,
    HappyAgentArtifactTitlesStore,
    HappyAgentArtifactViewerStore,
    ConversationEntry,
    ComposerSource,
    ExperimentsStore,
    GptLiveStore,
    ConversationToolCall,
    HappyAgentClockStore,
    HappyAgentToolMediaDocumentStore,
    HappyAgentCloudStore,
    HappyAgentTeamsStore,
    HappyAgentFileLineRange,
    HappyAgentFileTabKind,
    HappyAgentFileLink,
    HappyAgentFileTabSnapshot,
    HappyAgentConnectionStore,
    HappyAgentDebugLogStore,
    HappyAgentConversationArchiveConfirmSnapshot,
    HappyAgentConversationSnapshot,
    HappyAgentDeviceBridgesStore,
    HappyAgentDeviceBridgeSupportStore,
    HappyAgentFileLayout,
    HappyAgentWorkspaceFiles,
    HappyAgentCommentDraft,
    HappyAgentCommentId,
    HappyAgentFileComment,
    HappyAgentFileScope,
    HappyAgentFileSearch,
    HappyAgentFileViewMode,
    HappyAgentReview,
    HappyAgentHost,
    HappyAgentIntegrationStore,
    HappyAgentGroupId,
    HappyAgentMenusSnapshot,
    HappyAgentModelStore,
    HappyAgentModelSelection,
    HappyAgentNavigationOrderStore,
    HappyAgentSidebarCollapseStore,
    HappyAgentSidebarVisibilityStore,
    HappyAgentAttentionSnapshot,
    HappyAgentAttentionStore,
    HappyAgentBotAttention,
    HappyAgentPanelArtifactView,
    HappyAgentPanelSnapshot,
    HappyAgentRecentTabMemory,
    HappyAgentProjectAddSnapshot,
    HappyAgentPanelStore,
    HappyAgentPanelTabId,
    HappyAgentPanelTabSnapshot,
    HappyAgentBrowsersLiveStore,
    HappyAgentBrowserNetworkId,
    HappyAgentPanelChatSnapshot,
    HappyAgentPanelChatStore,
    HappyAgentPermissionMode,
    HappyAgentProfileStore,
    HappyAgentInboxItem,
    HappyAgentInboxSnapshot,
    HappyAgentInboxStore,
    HappyAgentInstructionsStore,
    HappyAgentSecurityPolicyStore,
    HappyAgentSecretsStore,
    HappyAgentClusterSecretsStore,
    HappyAgentAvailabilitySnapshot,
    HappyAgentProviderUsageStore,
    HappyAgentModelUsesStore,
    HappyAgentModelUsesDocument,
    HappyAgentCloudChatAccountSnapshot,
    HappyAgentCloudChatAccountStore,
    HappyAgentCloudProvidersStore,
    HappyAgentCloudUsageStore,
    HappyAgentProvidersStore,
    HappyAgentSessionLocation,
    HappyAgentVoiceSettingsStore,
    HappyAgentBot,
    HappyAgentChiefOfStaff,
    HappyAgentBotCreating,
    HappyAgentBotSubtask,
    HappyAgentSubtaskRoot,
    HappyAgentTask,
    HappyAgentTaskId,
    HappyAgentTaskRepository,
    HappyAgentBotId,
    HappyAgentFeedUnreadSnapshot,
    HappyAgentFeedUnreadStore,
    ProjectsVisibilityStore,
    ProjectsVisibilitySnapshot,
    HappyAgentGroupLifecycle,
    HappyAgentChangeTier,
    HappyAgentChangeTierId,
    HappyAgentChangeTiersSnapshot,
    HappyAgentChangeTiersStore,
    HappyAgentProjectGroup,
    HappyAgentWorktreeGroup,
    HappyAgentProjectId,
    HappyAgentServiceTier,
    HappyAgentSessionCreateInput,
    HappyAgentSessionId,
    HappyAgentTaskCreatePurpose,
    HappyAgentSessionSummary,
    ScrollbarVisibility,
    ThemeMode,
    SubagentSummary,
    HappyAgentTerminalStore,
    HappyAgentThinkingLevel,
    TitleShimmerStore,
    HappyAgentWindowStore,
    HappyAgentWorkspaceSnapshot,
    HappyAgentWorkspaceStore,
    HappyAgentAttachmentCompressionsStore,
    HappyAgentWorkingWait,
    HappyAgentWorktreeId,
    HappyAgentLinkOpenPlacement,
    HappyAgentBrowserClosure,
    HappyAgentCompute,
    HappyAgentSettingsStore,
    KeepAwakeMode,
    KeepAwakeStore,
    HappyNetworkDiagnosis,
    StatusBarStore,
    DesktopNotificationsStore,
} from "happy-desktop-state";
import {
    HAPPY_AGENT_FILE_LINK_READ_ONLY_REFUSAL,
    HAPPY_AGENT_PANEL_FILE_VIEW_ID,
    agentAuthor,
    happyAgentChangeTiersAssign,
    happyAgentArtifactAuthorLabel,
    happyAgentArtifactCatalogStoreNoop,
    type HappyAgentArtifactCatalogSnapshot,
    happyAgentArtifactCollaborative,
    HAPPY_AGENT_COLLABORATIVE_ARTIFACT_TYPES,
    happyAgentArtifactChatContext,
    happyAgentSearchStoreNone,
    happyAgentSurfaceCatalogStoreNoop,
    calendarTimeZones,
    happyAgentSurfaceChatSupported,
    happyAgentSurfaceShown,
    happyAgentArtifactNames,
    happyAgentArtifactSourceLabel,
    commandPaletteStoreNoop,
    experimentsStoreNoop,
    projectsVisibilityStoreNoop,
    projectsVisibilityConnection,
    happyAgentVersionAtLeast,
    HAPPY_AGENT_TASKS_VERSION,
    HAPPY_AGENT_TASK_CREATE_VERSION,
    happyAgentInboxStoreNoop,
    happyAgentNavigationOrderApply,
    happyAgentAvailabilityProject,
    happyAgentNavigationOrderStoreNoop,
    happyAgentSidebarCollapseStoreNoop,
    happyAgentSidebarVisibilityStoreNoop,
    happyAgentAttentionStoreNoop,
    happyAgentBotAttention,
    HAPPY_AGENT_BOT_INSTRUCTIONS_MAX_BYTES,
    happyAgentHumanMessageAuthor,
    happyAgentSessionGroupIdOf,
    happyAgentOwnerAuthor,
    happyAgentWindowStoreNoop,
    happyAgentSettingsStoreCreate,
    keepAwakeStoreCreate,
    statusBarStoreNoop,
    desktopNotificationsStoreNoop,
    titleShimmerStoreNoop,
    type HappyAgentConversationSource,
    type HappyAgentSurface,
    type HappyAgentSurfaceCatalogSnapshot,
    type HappyAgentSurfaceCatalogStore,
    type HappyAgentSurfaceId,
    type HappyAgentVaultItemId,
    type HappyAgentSearchStore,
    type HappyAgentSurfaces,
    type HappyAgentViewers,
    type HappyAgentTodoListStore,
    type HappyAgentSurfaceDocumentStore,
    type HappyAgentCalendarStore,
    type HappyAgentVaultStore,
    type HappyAgentFilesStore,
} from "happy-desktop-state";
import {
    type AgentWaitStatus,
    AppShell,
    CopyButton,
    type HeaderPillAppearance,
    Icon,
    Banner,
    BrowserPanel,
    type BrowserClosure,
    DevBuildMenu,
    type ArtifactLiveRenderer,
    type BrowserContentRenderer,
    type BrowserContext,
    type BrowserPanelProps,
    type BrowserStartRefusal,
    type BrowserStartTool,
    HtmlPreviewFrame,
    type HtmlPreviewRenderer,
    type LivePerformanceStore,
    type ConsoleWatchStore,
    consoleWatchStoreNoop,
    SidebarConsoleAction,
    SidebarDownloadsAction,
    type MediaWindowOpener,
    Button,
    CommandPalette,
    localAgoTime,
    CommandPaletteResults,
    type CommandPaletteResultsRow,
    type CommandPaletteResultsSection,
    commandPaletteResultsRows,
    ContextMeter,
    ChangedFileDiff,
    FileChangeDiff,
    CodeEditor,
    ComposerFooterBar,
    ComposerModelControl,
    ComposerThisComputer,
    type ComposerModelUsageWatch,
    ConversationDock,
    PaneHeader,
    type PaneHeaderChrome,
    type ConversationDockProps,
    type ConversationSwitchTarget,
    type ConversationFileActions,
    ConversationFileActionsContext,
    ConversationView,
    DeferredPane,
    EmptyState,
    FileBrowser,
    FileEditor,
    FilePreview,
    FormRow,
    type FilePreviewKind,
    filePreviewKind,
    ConversationMediaLightbox,
    MarkdownDiff,
    markdownDiffCompute,
    MarkdownDocument,
    ConfirmPopover,
    Modal,
    ModalOverlay,
    ModalOverlayPresence,
    ReviewStream,
    HappyAgentActivityHeading,
    HappyAgentActivityPanel,
    type HappyAgentActivityCompute,
    type HappyAgentActivityRepository,
    fileTreeBuild,
    fileTreeExpanded,
    fileTreeFlatten,
    fileTreeRanked,
    filePathMatches,
    fileNameCompare,
    type FileLinkOpenHandler,
    type FileDownload,
    type FileReveal,
    type FileOpenHandler,
    type LinkOpenHandler,
    type LinkOpenPlacement,
    type FileTreeExpansion,
    type FileTreeBuildEntry,
    HappyAgentCreateBotPage,
    HappyAgentCreateTaskPage,
    NewTabComposerTarget,
    type NewTabPickerProps,
    HappyAgentPrivateTaskBar,
    TaskAudienceSwitch,
    HappyAgentProjectCloneDialog,
    HappyAgentTaskBrowseDialog,
    filePick,
    PICTURE_PICKER_ACCEPT,
    HappyAgentSurfaceCreateDialog,
    HappyAgentSurfaceUnsupportedPage,
    HappyAgentSurfaceNotMadePage,
    HappyAgentSurfaceReferencePage,
    type HappyAgentSurfaceReferenceView,
    HappyAgentSurfaceChatPanel,
    type HappyAgentSurfaceChatToggle,
    type HappyAgentSurfaceWidthToggle,
    HappyAgentTodoSurfacePage,
    HappyAgentDocumentSurfacePage,
    HappyAgentCalendarSurfacePage,
    HappyAgentVaultSurfacePage,
    HappyAgentFilesPage,
    type HappyAgentFilesPageMain,
    type HappyAgentDocumentSurfaceContent,
    type DocumentEditorUser,
    type HappyAgentSurfaceMemberView,
    type HappyAgentSurfaceView,
    HappyAgentProjectSettingsDialog,
    HappyAgentBotSettingsDialog,
    HappyAgentSessionControls,
    type HappyAgentSessionControlsProps,
    type HappyAgentUserInputAnswerMap,
    HappyAgentUsagePanel,
    HappyAgentDevicesPanel,
    SegmentedControl,
    Sidebar,
    SidebarFooter,
    SidebarSpaceBar,
    SidebarConnectionAction,
    SidebarAnnouncement,
    LiquidMetalMark,
    SidebarErrorNotice,
    MenuButton,
    SidebarAgentUpdate,
    SidebarBugReport,
    composerTypingFocusAtEnd,
    SidebarUpdateAction,
    Switch,
    HappyAgentInboxPage,
    HappyAgentArtifactsPage,
    HappyAgentArtifactsPanel,
    HappyAgentArtifactViewer,
    type HappyAgentArtifactFace,
    type HappyAgentArtifactLabels,
    type HappyAgentArtifactSourceChoice,
    TabbedPane,
    type TabbedPaneProps,
    TaskLayout,
    Badge,
    type TaskLayoutPaneName,
    TextField,
    TerminalPanel,
    ToolCallPreview,
    TransferZone,
    RenderErrorBoundary,
    RetainedViews,
    type RetainedView,
    ViewErrorFallback,
    type TabTransferTarget,
    WindowDragRegion,
    happyAgentComposerModelControlProps,
    type HappyAgentComposerModelCloudAccount,
    happyAgentComposerModelUsageWatch,
    sidebarReorderMove,
    type GenUiClusterSecretHost,
    type GenUiComputeApprovalHost,
    type GenUiHandbookHost,
    type GenUiTeamComputersHost,
    type GenUiPluginHost,
    type GenUiSecretHost,
    type MenuItem,
    type FileTreeCheckout,
    type FileTreeNode,
    type KeyboardShortcut,
    type RepositoryStackEntry,
    type SidebarItem,
    type SidebarNumberShortcutTarget,
    type SidebarReorder,
    type SidebarSection,
    type TabItem,
    WindowShortcuts,
    WorkspaceLifecycleLane,
    WorkspaceLifecycleNotice,
    workspaceLifecycleNoticeLines,
    WorkFloaty,
    type WorkFloatyRow,
    Tooltip,
    type WorkspaceLifecyclePhase,
    ChatAttachmentsList,
    ImageViewer,
    VideoViewer,
    type BrowserContentProps,
    PEEK_ENABLED,
    PeekLinksContext,
    PeekSheet,
    type PeekLink,
    type PeekLinks,
    type GenUiActionHandler,
    type GenUiActionType,
} from "happy-desktop-ui";
import { APP_SHORTCUTS } from "./appShortcuts";
import { messagingItemRows } from "./chatAttachmentRows";
import { happyAgentConversationContent, happyAgentHomeCardsStoreNone } from "happy-desktop-state";
import {
    newTabChannelFinder,
    newTabDmFinder,
    newTabStore,
    newTabTargetLabel,
    type NewTabHost,
} from "./newTab";
import { HappyAgentVersionProvider } from "./HappyAgentVersionProvider";
import {
    commandPaletteIndexMove,
    commandPaletteResults,
    commandPaletteRowAt,
    type CommandPaletteCommand,
    type CommandPaletteContext,
    type CommandPaletteRow,
    type CommandPaletteSettingRow,
    type CommandPaletteTab,
} from "./commandPaletteResults";
import { openExternalLink } from "./externalLink";
import { happyNetworkPortalSignInOpen } from "./happyNetworkBrowser";
import {
    BUG_REPORT_DISCORD_URL,
    BUG_REPORT_X_URL,
    bugReportDraft,
    bugReportPlaceLink,
    type BugReportInvalidMessage,
    type AppBugReportHost,
} from "./bugReport";
import { changedFileRenderedDiffOffered } from "./changedFileRenderedDiff";
import { fileDownload, fileDownloadsStore } from "./fileDownload";
import { imageCopy } from "./imageCopy";
import { textCopy } from "./textCopy";
import { reactFrameInputUpdate, reactFrameSubscribe } from "./reactFrameSubscribe";
import { useDisposableLease } from "./useDisposableLease";
import {
    taskBrowserLabel,
    taskPanesOf,
    taskTabIdOf,
    taskTabReorderIndex,
    taskTabStripId,
    type TaskPanes,
} from "./taskLayoutPanes";
import {
    fileSizeFormat,
    HappyAgentToolMediaPreview,
    type HappyAgentPreviewMedia,
} from "./views/HappyAgentToolMediaPreview";
import { BlueprintView } from "./views/BlueprintView";
import { ChannelPinnedMessagesSlot, PinnedMessagesSlot } from "./views/PinnedMessagesSlot";
import { conversationReceiptsOf, ReceiptsSlot, useReceipts } from "./views/receipts";
import { typingSentence } from "./views/typingSentence";
import {
    HappyAgentSpacesSurface,
    openedSpaceSections,
    spaceRowId,
    type SpacesProps,
} from "./views/HappyAgentSpacesSurface";
import { HappyAgentPipelinesSurface } from "./views/HappyAgentPipelinesSurface";
import {
    AUTOMATA_NONE,
    AUTOMATA_ITEM,
    automataSidebarItems,
    automatonRowId,
    automatonRowParse,
    HappyAgentAutomatonSurface,
    HappyAgentAutomationsSurface,
    type HappyAgentAutomatonLinks,
} from "./views/HappyAgentAutomataSurface";
import { useFeatureAvailable } from "./featureAvailable";
import {
    HappyAgentUserProfileSurface,
    userProfileIdentityOf,
} from "./views/HappyAgentUserProfileSurface";
import { HappyAgentFeedSurface } from "./views/HappyAgentFeedSurface";
import { HappyAgentActivityGroupsSurface } from "./views/HappyAgentActivityGroupsSurface";
import {
    ComputerPreviewGroupSurface,
    ComputerPreviewHeaderButtonSurface,
    ComputerPreviewTabView,
} from "./views/ComputerPreviewSurfaces";
import { HappyAgentActivityHeaderStatusSurface } from "./views/HappyAgentActivityHeaderStatusSurface";
import { HappyAgentViewersSlot } from "./views/HappyAgentViewersSlot";
import { HappyAgentShareSurface } from "./views/HappyAgentShareSurface";
import { AppComputeMachineDialogs } from "./views/AppComputeSettings";
import { AppRepositoryDialog } from "./views/AppRepositoriesSettings";
import { botFace, ownerInitials, taskFace } from "./agentFaces";
import {
    layoutOwnerChangeStats,
    subtaskChangeStats,
    subtaskRepositoryStack,
    taskChangeStats,
    taskRepositoryStack,
    type TaskChangeStats,
    type TaskRepositories,
} from "./taskRepositories";
import { sidebarReadAheadRows } from "./sidebarReadAhead";
import {
    SIDEBAR_LAYOUT_MENU_REMOVE,
    SIDEBAR_LAYOUT_RECENTS_SECTION,
    SPACE_MENU_AVATARS_ADD,
    SPACE_MENU_ICONS_ADD,
    SPACE_MENU_LIST_ADD,
    SPACE_MENU_REMOVE,
    sidebarLayoutActiveOf,
    sidebarLayoutBlocksOf,
    sidebarLayoutMenuItems,
    sidebarLayoutMenuSelect,
    sidebarLayoutEntriesShared,
    SIDEBAR_LAYOUT_MENU_SHARE,
    sidebarLayoutAfterOf,
    sidebarLayoutPlaceOf,
    sidebarLayoutSectionIs,
    sidebarLayoutSpaceMenuItems,
    sidebarLayoutView,
    sidebarLayoutWidgetOfSection,
    type SidebarLayoutEntries,
} from "./sidebarLayoutSections";
import type {
    AppHappyAgentDaemonSnapshot,
    AppHappyAgentDaemonStore,
} from "./views/AppHappyAgentSettingsView";
import {
    happyAgentSettingsPageOpen,
    happyAgentSettingsSectionOf,
} from "./views/AppHappyAgentSettingsView";
import type {
    AppHappyAgentOutageStore,
    AppHappyAgentReleaseNotesStore,
    AppHappyAgentUpdateSnapshot,
    AppHappyAgentUpdateStore,
} from "./agentUpdate";
import type { AppSidebarAnnouncementStore } from "./sidebarAnnouncement";
import { agentUpdateCardView, type AgentUpdateCatalog } from "./agentUpdateCardView";

/** The people store of a connection that keeps no artifacts: nobody is named. */
const PEOPLE_NONE: ReadonlyMap<string, string> = new Map();
const peopleNoop = () => PEOPLE_NONE;
const peopleSubscribeNoop = () => () => undefined;
/** No previews, where the server keeps none or no conversation is open. */
const PREVIEWS_NONE: HappyAgentPreviewsAgentSnapshot = {
    availability: "unsupported",
    items: [],
    loading: false,
    error: null,
};
const previewsNoneGet = () => PREVIEWS_NONE;
const previewsNoneSubscribe = () => () => undefined;

const sidebarDaemonUnavailable: AppHappyAgentDaemonSnapshot = {
    install: { phase: "idle" },
    managed: false,
    operation: "idle",
    runtime: "stopped",
    updateAvailable: false,
    versions: [],
};

const setupSubscribeNone = () => () => undefined;

/** Stands in wherever no machine-local agent is managed, such as a browser. */
const sidebarDaemonStoreNoop: AppHappyAgentDaemonStore = {
    daemonCheck: () => undefined,
    daemonInstall: () => undefined,
    daemonInstallDismiss: () => undefined,
    daemonInstallKill: () => undefined,
    daemonRestart: () => undefined,
    daemonUpgrade: () => undefined,
    daemonVersionSelect: () => undefined,
    get: () => sidebarDaemonUnavailable,
    subscribe: () => () => undefined,
};

/** Stands in wherever no update of a machine-local agent can be under way. */
/**
 * What the composer says while the Happy Agent is draining or restarting. The
 * draft stays editable underneath and nothing is sent until it is back.
 */
function agentRestartingNotice(): readonly string[] {
    return [t().app.composer.restarting];
}
function agentOfflineNotice(): readonly string[] {
    return [t().app.composer.offline];
}

const agentUpdateStoreNoop: AppHappyAgentUpdateStore = {
    cardToggle: () => undefined,
    chiefOfStaffAsk: () => undefined,
    get: () => undefined,
    restartNow: () => undefined,
    subscribe: () => () => undefined,
    updateRetry: () => undefined,
};

const agentReleaseNotesStoreNoop: AppHappyAgentReleaseNotesStore = {
    get: () => undefined,
    subscribe: () => () => undefined,
};

const sidebarAnnouncementStoreNoop: AppSidebarAnnouncementStore = {
    get: () => undefined,
    subscribe: () => () => undefined,
    announcementOpen: () => undefined,
    announcementDismiss: () => undefined,
};

const agentOutageStoreNoop: AppHappyAgentOutageStore = {
    restartNow: () => undefined,
    get: () => undefined,
    restart: () => undefined,
    subscribe: () => () => undefined,
};

/**
 * The clock an update's elapsed time is read against. It ticks only while a
 * running update's card is subscribed to it.
 */
const agentUpdateClock = happyAgentClockStoreCreate();
const AGENT_UPDATE_CLOCK_STOPPED = (): undefined => undefined;

/**
 * The footer's update slot while an update runs. Its own component so the
 * elapsed time ticking once a second redraws only the card, not the window.
 */
function AgentUpdateSidebar(props: {
    readonly snapshot: AppHappyAgentUpdateSnapshot;
    readonly store: AppHappyAgentUpdateStore;
    readonly catalog: AgentUpdateCatalog;
    readonly onConversationOpen: (groupId: string, sessionId: string) => void;
}) {
    const { snapshot, store } = props;
    const progress = snapshot.progress;
    const ticking =
        progress.kind !== "done" && progress.kind !== "failed" && progress.startedAt !== undefined;
    const now = useSyncExternalStore(
        ticking ? agentUpdateClock.subscribe : SUBSCRIBE_NONE,
        ticking ? agentUpdateClock.get : AGENT_UPDATE_CLOCK_STOPPED,
        ticking ? agentUpdateClock.get : AGENT_UPDATE_CLOCK_STOPPED,
    );
    return (
        <SidebarAgentUpdate
            chiefOfStaffPending={snapshot.chiefOfStaff === "pending"}
            {...(snapshot.chiefOfStaffName === undefined
                ? {}
                : { chiefOfStaffName: snapshot.chiefOfStaffName })}
            expanded={snapshot.expanded}
            hidden={!snapshot.revealed}
            onCollapse={store.cardToggle}
            onToggle={store.cardToggle}
            view={agentUpdateCardView(progress, props.catalog, props.onConversationOpen, now)}
            {...(progress.kind === "draining" && progress.restartNow !== "unavailable"
                ? {
                      onRestartNow: store.restartNow,
                      restartNowPending: progress.restartNow === "pending",
                  }
                : {})}
            {...(progress.kind === "failed"
                ? {
                      ...(progress.retryable ? { onRetry: store.updateRetry } : {}),
                      ...(snapshot.chiefOfStaff === "unavailable"
                          ? {}
                          : { onChiefOfStaffAsk: store.chiefOfStaffAsk }),
                  }
                : {})}
        />
    );
}

/**
 * What the sidebar has to say about the agent, if anything.
 *
 * Only a downloaded version waiting to be installed gets a footer action.
 * Download status stays in Settings, and an agent managed outside Happy takes
 * no space here.
 */
function agentUpdateOffer(daemon: AppHappyAgentDaemonSnapshot):
    | {
          readonly status: "downloaded";
          readonly version: string;
      }
    | undefined {
    if (!daemon.managed || daemon.install.phase !== "idle") return undefined;
    if (daemon.readyVersion !== undefined)
        return { status: "downloaded", version: daemon.readyVersion };
    return undefined;
}

/**
 * The parts of this app every server it opens shares, each with its own
 * version and update state, for Settings › Versions.
 */
export interface AppHappyAgentAppVersions {
    readonly renderer?: HappyAgentVersionsComponent;
    readonly native?: HappyAgentVersionsComponent;
    readonly onRendererReload?: () => void;
    readonly onNativeRestart?: () => void;
    /** Checks the renderer and the native app for newer releases now. */
    readonly onUpdatesCheck?: () => void;
}

export interface AppHappyAgentUpdate {
    readonly action: "refresh" | "restart";
    readonly detail?: string;
    readonly status: "available" | "downloading" | "downloaded";
    readonly version?: string;
}

/** One Happy Agent this window can address, with its own catalog and surface stores. */
export interface AppHappyAgentEntry {
    readonly id: string;
    /** Host-published connection identity; absent only for the host itself. */
    readonly remoteId?: string;
    readonly label: string;
    readonly status: "connecting" | "connected" | "disconnected" | "error";
    readonly message?: string;
    /**
     * Why this device can't get through to this server, while a connection
     * that leaves this device is failing: `message` then says so. Absent for
     * this computer's own Happy Agent and a machine behind the host.
     */
    readonly network?: HappyNetworkDiagnosis;
    readonly version?: string;
    /**
     * The installation this connection reaches, as its health reports it.
     * Absent on an older daemon, which has no links that leave the app.
     */
    readonly instanceId?: string;
    /** A team server added by its address: that address, as the host Happy Agent normalized it. */
    readonly serverUrl?: string;
    /**
     * A Happy Cloud server. It refuses to archive, delete, or demote its Chief
     * of Staff, so nothing here offers to.
     */
    readonly happyCloud?: true;
    /**
     * A Happy Cloud server's web app, `https://<name>.happybases.com`: its
     * links leave the app as plain links into it rather than share links.
     */
    readonly webOrigin?: string;
    /** This Happy Agent runs no workspaces, so it has no projects to offer. */
    readonly workspacesUnavailable?: true;
    readonly projects: readonly HappyAgentProjectGroup[];
    /**
     * This Happy Agent's bots. They are listed under a heading of their own
     * above its projects and are not projects: a bot offers no
     * new-conversation control and no settings, because it is one permanent
     * conversation with nothing to configure.
     */
    readonly bots: readonly HappyAgentBot[];
    /**
     * The name this server's Chief of Staff goes by, the one it last went by
     * on this device until the server answers. Absent while neither is known,
     * where the generic "Chief of Staff" stands.
     */
    readonly chiefOfStaffName?: string | undefined;
    /**
     * Bots this window has asked this Happy Agent for that it has not listed
     * yet. Each stands under the Bots heading as a row being made, the way a
     * worktree does while its checkout is prepared, so asking for a bot shows
     * at once rather than when the host answers. Absent on a host that does
     * not report them, which reads as none.
     */
    readonly botsCreating?: readonly HappyAgentBotCreating[];
    readonly projectsStatus: "loading" | "ready" | "error";
    /**
     * Where adding a folder to this Happy Agent as a project stands. Absent on a host
     * that does not report it, which reads as nothing being added — the same way
     * a host with no live stores supplies no `session`.
     */
    readonly projectAdd?: HappyAgentProjectAddSnapshot;
    /**
     * Bot subtasks whose archive or move the host refused, by the task's
     * conversation. The reason is stated under the Bots heading for as long as
     * the task is still listed. Absent reads as none.
     */
    readonly subtaskFailures?: ReadonlyMap<
        string,
        {
            readonly action: "archive" | "reorder" | "layout";
            readonly error: { readonly message: string };
        }
    >;
    /**
     * Bots whose archive or new picture was refused, by bot. The reason is
     * stated under the Bots heading for as long as the bot is still listed.
     * Absent reads as none.
     */
    readonly botFailures?: ReadonlyMap<
        string,
        { readonly action: "archive" | "picture"; readonly error: { readonly message: string } }
    >;
    /**
     * The tasks the reader has joined on this Happy Agent, in the reader's own
     * order. They are listed under a heading of their own below the bots, and a
     * task's row is a bot's row worn by its owner's face. Absent reads as none.
     */
    readonly tasks?: readonly HappyAgentTask[];
    /**
     * The repositories each joined task works in, by task, which its row and
     * header wear instead of the owner's face. Absent on anything but Happy
     * Cloud, and a task missing from it wears its face as before.
     */
    readonly taskRepositories?: TaskRepositories;
    /**
     * Task acts the host refused — a join, leave, move, archive, rename, layout change, privacy
     * change, or deletion — by task. The reason is stated under the Tasks heading. Absent reads as
     * none.
     */
    readonly taskFailures?: ReadonlyMap<
        string,
        {
            readonly action:
                | "join"
                | "leave"
                | "reorder"
                | "archive"
                | "unarchive"
                | "rename"
                | "privacy"
                | "delete"
                | "layout";
            readonly error: { readonly message: string };
        }
    >;
    /**
     * The task open in the window while it is not among `tasks`: one the
     * reader had not joined or had left, which opening it joins them to, or
     * an archived one. It stands at the top of Recent until it is in their
     * list or they move off it. Absent reads as none.
     */
    readonly taskVisiting?: HappyAgentTask;
    /**
     * Why the picture chosen for this server when it was created was not kept.
     * The server is there either way; this is said once in the sidebar's notice
     * until dismissed. Absent reads as none.
     */
    readonly pictureFailure?: string;
    /**
     * This window created the server in this run and the reader has not left
     * its setup since: the setup's bar leads with the step that created it.
     */
    readonly created?: true;
    /**
     * The server stopped accepting this window's sign-in, and where signing in
     * again has got to. Absent while the sign-in holds.
     */
    readonly signIn?: AppHappyAgentSignIn;
    /**
     * A Happy Cloud server that is not letting its member in: on its waitlist,
     * or suspended. The sign-in holds; absent while the server lets them in.
     */
    readonly access?: AppHappyAgentAccess;
    /** The live stores for this Happy Agent, present once its connection is up. */
    readonly session?: AppHappyAgentSession;
    /** Authenticated setup is available before protected product stores load. */
    readonly setup?: AppHappyAgentSetup;
}

/** Why a Happy Cloud server is not letting its member in. */
export interface AppHappyAgentAccess {
    readonly state: "waitlisted" | "banned";
}

/** Where signing in again to one server stands. */
export type AppHappyAgentSignIn =
    /**
     * `first`: this app has not signed in to the server since it started, as
     * when the server was just added. `ended`: a sign-in it held stopped working.
     */
    | { readonly phase: "required"; readonly reason: "first" | "ended" }
    /** The browser is open at `host`, where the person is signing in. */
    | { readonly phase: "browser"; readonly host?: string }
    | { readonly phase: "failed"; readonly message: string };

export interface AppHappyAgentSetup {
    readonly welcome: import("happy-desktop-state").WelcomeStore;
    readonly onboarding: import("happy-desktop-state").HappyAgentOnboardingStore;
    readonly profile: HappyAgentProfileStore;
    /** Counts pairing codes down during setup, before the session's stores load. */
    readonly clock: HappyAgentClockStore;
    readonly retry: () => void;
    /** A Happy Cloud server's AI connections, for its onboarding's AI step. */
    readonly cloudProviders?: () =>
        | import("happy-desktop-state").HappyAgentCloudProvidersStore
        | undefined;
    /** A Happy Cloud server's plugins, for its onboarding's plugins step. */
    readonly plugins?: () => import("happy-desktop-state").HappyAgentPluginsStore | undefined;
    /** A Happy Cloud server's payments, for its onboarding's payment steps. */
    readonly payments?: () => import("happy-desktop-state").HappyAgentPaymentsStore | undefined;
    /** The team's own providers, which onboarding's AI step adds a custom one to. */
    readonly providers?: () => import("happy-desktop-state").HappyAgentProvidersStore;
}

export interface AppHappyAgentSession {
    readonly welcome?: import("happy-desktop-state").WelcomeStore;
    readonly onboarding?: import("happy-desktop-state").HappyAgentOnboardingStore;
    readonly clock: HappyAgentClockStore;
    readonly connection: HappyAgentConnectionStore;
    /** This Happy Agent installation's WorkOS account. */
    readonly cloud?: () => HappyAgentCloudStore;
    /** WorkOS organizations, available on agents with the Teams API. */
    readonly teams?: () => HappyAgentTeamsStore;
    /** This Happy Agent's retained connection, reconciliation, and SSE diagnostics. */
    readonly debugLog?: HappyAgentDebugLogStore;
    readonly host: HappyAgentHost;
    /** This Happy Agent's own model catalog, read by the settings window's pickers. */
    readonly models: HappyAgentModelStore;
    /** This Happy Agent installation's live Happy Mobile integration. */
    readonly happyIntegration?: () => HappyAgentIntegrationStore;
    /** Phones paired directly with this Happy Agent, and the pairing that adds one. */
    readonly mobileConnector?: () => import("happy-desktop-state").HappyAgentMobileConnectorStore;
    readonly workspace: HappyAgentWorkspaceStore;
    /**
     * Every question this Happy Agent's agents are waiting on. Absent when the machine
     * offers no question feed, which is why the inbox row is absent too rather
     * than opening onto an empty queue that means nothing.
     */
    readonly inbox?: HappyAgentInboxStore;
    /**
     * How much of each provider account's plan this machine has spent, read by
     * the Usage settings category. Absent when the machine reports no usage,
     * which leaves that category saying so rather than listing accounts that
     * mean nothing.
     */
    readonly providerUsage?: HappyAgentProviderUsageStore;
    /** Which model configurations this client sends with, for the model picker's quick picks. */
    readonly modelUses?: HappyAgentModelUsesStore;
    /** The identity this Happy Agent authors work as, as its profile settings edit it. */
    readonly profile?: () => HappyAgentProfileStore | undefined;
    /**
     * Which model providers this machine will use, as the Inference settings
     * category reads and switches them. Absent on a host that cannot change the
     * machine's configuration, which leaves that category saying so.
     */
    readonly providers?: HappyAgentProvidersStore;
    /**
     * Signing Codex, Claude, and Grok accounts in to a credential only this
     * installation uses; absent or undefined where the daemon does not offer it.
     */
    readonly providerSignIn?: () =>
        | import("happy-desktop-state").HappyAgentProviderSignInStore
        | undefined;
    /** Settings › Members, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly members?: () => import("happy-desktop-state").HappyAgentMembersStore | undefined;
    readonly messaging?: () => HappyMessagingStore | undefined;
    readonly messagingChannel?: (
        channelId: HappyMessagingChannelId,
    ) => HappyMessagingChannelStore | undefined;
    /** One channel's side pane, beside it; absent or undefined off Happy Cloud. */
    readonly messagingSide?: (
        channelId: HappyMessagingChannelId,
    ) => import("happy-desktop-state").HappyMessagingSideStore | undefined;
    readonly messagingMedia?: (
        channelId: HappyMessagingChannelId,
        digest: import("happy-desktop-state").HappyMessagingFileDigest,
        variant?: "preview" | "poster",
    ) => string | undefined;
    /** Previews of the links in people's messages; absent or undefined off Happy Cloud. */
    readonly linkPreviews?: () => import("happy-desktop-state").LinkPreviewsStore | undefined;
    /** Where a link preview's picture is read, by its digest. */
    readonly linkPreviewImage?: (
        digest: import("happy-desktop-state").LinkPreviewImageDigest,
    ) => string | undefined;
    /** One member's profile, on Happy Cloud; absent or undefined elsewhere. */
    readonly userProfile?: (
        userId: string,
    ) => import("happy-desktop-state").HappyAgentUserProfileStore | undefined;
    /** Settings › Repositories, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly repositories?: () =>
        | import("happy-desktop-state").HappyAgentRepositoriesStore
        | undefined;
    /** The plugins this machine offers and its team installed; absent or undefined where it offers none. */
    readonly plugins?: () => import("happy-desktop-state").HappyAgentPluginsStore | undefined;
    /** Settings › Skills: the skills agents see; it says itself whether the server serves them. */
    readonly skills?: () => import("happy-desktop-state").HappyAgentSkillsStore;
    /**
     * Which features are available to the person, by the feature plugins their
     * account has installed, on Happy Cloud; absent or undefined elsewhere,
     * where every feature is available.
     */
    readonly featureAvailability?: () =>
        | import("happy-desktop-state").FeatureAvailabilityStore
        | undefined;
    /** The pipelines a Happy Cloud server runs; absent or undefined anywhere it runs none. */
    readonly pipelines?: () => import("happy-desktop-state").PipelinesStore | undefined;
    /**
     * The team's handbook on a Happy Cloud server whose health says
     * `capabilities.handbook`; absent or undefined elsewhere, which keeps the
     * global instructions in Settings instead.
     */
    readonly handbook?: () => import("happy-desktop-state").HappyAgentHandbookStore | undefined;
    /** One pipeline's page; undefined wherever `pipelines` is. */
    readonly pipeline?: (
        pipelineId: string,
    ) => import("happy-desktop-state").PipelineStore | undefined;
    /** One pipeline run, live; undefined wherever `pipelines` is. */
    readonly pipelineRun?: (
        runId: string,
    ) => import("happy-desktop-state").PipelineRunStore | undefined;
    /** Reads one pipeline run ahead of a likely open. */
    readonly pipelineRunPreload?: (runId: string) => void;
    /** One node's log in one run, live; undefined wherever `pipelines` is. */
    readonly pipelineNodeLog?: (
        runId: string,
        nodeId: string,
    ) => import("happy-desktop-state").PipelineNodeLogStore | undefined;
    /** Everyone on the team, which names the people and agents pipelines credit. */
    readonly team?: () => import("happy-desktop-state").HappyAgentTeamRoster;
    /** The repositories one cloud agent checked out; absent or undefined anywhere but Happy Cloud. */
    readonly checkouts?: (
        agentId: string,
    ) => import("happy-desktop-state").HappyAgentCheckoutsStore | undefined;
    /** The Happy Cloud account one chat runs on; absent or undefined anywhere but Happy Cloud. */
    readonly cloudChatAccount?: (
        agentId: string,
    ) => import("happy-desktop-state").HappyAgentCloudChatAccountStore | undefined;
    /** Every checkout of a task's agents, its subtasks' included; undefined anywhere but Happy Cloud. */
    readonly taskCheckouts?: (
        agentIds: readonly string[],
    ) => import("happy-desktop-state").HappyAgentCheckoutsStore | undefined;
    /** The Gen UI actions a Happy Cloud server runs, such as secret forms; absent or undefined elsewhere. */
    readonly genUiActions?: () => import("happy-desktop-state").HappyAgentGenUiActions | undefined;
    /** Submits Gen UI plugin and secret results on Happy Cloud; absent or undefined elsewhere. */
    readonly genUiActionResults?: () =>
        | import("happy-desktop-state").HappyAgentGenUiActionResultsStore
        | undefined;
    /** Gen UI forms' local answers and their submission on Happy Cloud; absent or undefined elsewhere. */
    readonly genUiForms?: () => import("happy-desktop-state").HappyAgentGenUiFormsStore | undefined;
    /** The same forms for an automaton's chat, which has them on any Happy Cloud server. */
    readonly automatonGenUiForms?: () =>
        | import("happy-desktop-state").HappyAgentGenUiFormsStore
        | undefined;
    /** GenUI Forms, served or (`preview`) preview data; absent or undefined elsewhere. */
    readonly formRequests?: (
        preview: boolean,
    ) => import("happy-desktop-state").HappyAgentFormRequestsStore | undefined;
    /** Settings › Administration, on a Happy Cloud server; absent or undefined elsewhere. */
    /** The server's home cards; undefined where the server keeps none. */
    readonly homeCards?: () => import("happy-desktop-state").HappyAgentHomeCardsStore | undefined;
    readonly onboardingSettings?: () =>
        | import("happy-desktop-state").HappyAgentOnboardingSettingsStore
        | undefined;
    /** Settings › Billing, on a Happy Cloud server that takes payments; absent or undefined elsewhere. */
    readonly payments?: () => import("happy-desktop-state").HappyAgentPaymentsStore | undefined;
    /** Settings › Compute, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly compute?: () => import("happy-desktop-state").HappyAgentComputeStore | undefined;
    /** Settings › Tunnels, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly tunnels?: () => import("happy-desktop-state").HappyAgentTunnelsStore | undefined;
    /** Settings › Sandboxes, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly sandboxes?: () => import("happy-desktop-state").HappyAgentSandboxesStore | undefined;
    /** Settings › Devices, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly cloudDevices?: () => import("happy-desktop-state").HappyCloudDevicesStore | undefined;
    /** One Happy Cloud computer's live system monitor, opened from Settings › Compute. */
    readonly computerMonitor?: (
        computerId: string,
    ) => import("happy-desktop-state").HappyAgentSystemMonitorStore | undefined;
    /** Settings › Teams, on a Happy Cloud server; absent or undefined elsewhere. */
    readonly cloudTeams?: () => import("happy-desktop-state").HappyCloudTeamsStore | undefined;
    /** Settings › Usage's daily token history; absent or undefined where it cannot be read. */
    readonly dailyUsage?: () => import("happy-desktop-state").HappyAgentDailyUsageStore | undefined;
    /**
     * Settings › Usage's per-person activity, on a Happy Cloud server that says
     * `memberActivity`; absent or undefined elsewhere.
     */
    readonly memberActivity?: () =>
        | import("happy-desktop-state").HappyAgentMemberActivityStore
        | undefined;
    /**
     * Settings › Inference, on a Happy Cloud server in the desktop or on
     * the web; absent or undefined elsewhere.
     */
    readonly cloudProviders?: () =>
        | import("happy-desktop-state").HappyAgentCloudProvidersStore
        | undefined;
    /** How much each provider's pooled accounts have used, for Settings › Inference and the model picker on Happy Cloud. */
    readonly cloudUsage?: () => import("happy-desktop-state").HappyAgentCloudUsageStore | undefined;
    /**
     * Settings › AI providers › This computer: this computer as one of the
     * reader's own on the server, run by the desktop, and the AI sign-ins the
     * server found on it. Absent, or answering undefined, anywhere but a
     * Happy Cloud server reached from a desktop that runs one.
     */
    readonly thisComputer?: () =>
        | import("happy-desktop-state").HappyAgentThisComputerStore
        | undefined;
    /** The voice controller and prompt this machine's calls start with, as Voice settings edit them. */
    readonly voiceSettings?: HappyAgentVoiceSettingsStore;
    /** This connection's authenticated person's task membership preference. */
    readonly taskSettings?: () => import("happy-desktop-state").HappyAgentTaskSettingsStore;
    /** The reader's sidebar preferences kept with their account, on a server that keeps them. */
    readonly sidebarSettings?: () => import("happy-desktop-state").HappyAgentSidebarSettingsStore;
    /** The person's new sidebar on this server, where it lays one out. */
    readonly sidebarLayout?: () =>
        | import("happy-desktop-state").HappyAgentSidebarLayoutStore
        | undefined;
    /** Whether the server draws the new sidebar; undefined until its health has been heard. */
    readonly sidebarLayoutOffered?: () => boolean | undefined;
    /** Sharing a Happy Space or an automaton with people, on a server that can. */
    readonly shares?: () => import("happy-desktop-state").HappyAgentSharesStore | undefined;
    /**
     * Changing the icon of a task, a Happy Space, a channel, or an artifact,
     * on a server that keeps them.
     */
    readonly entityAvatars?: () =>
        | import("happy-desktop-state").HappyAgentEntityAvatarsStore
        | undefined;
    /** Whether the reader shares their read receipts, kept with their account. */
    readonly receiptsSettings?: () => import("happy-desktop-state").HappyAgentReceiptsSettingsStore;
    /** One conversation's pinned messages, on a server that keeps them. */
    readonly messagePins?: (
        conversation: import("happy-desktop-state").HappyMessagePinsConversation,
    ) => import("happy-desktop-state").HappyMessagePinsStore | undefined;
    /** The read receipts of the reader's own messages in a channel, where the server keeps them. */
    readonly receipts?: (
        conversation: import("happy-desktop-state").HappyReceiptsConversation,
    ) => import("happy-desktop-state").HappyReceiptsStore | undefined;
    /** The reader's inbox, Activity's "For you", where the server keeps one. */
    readonly activityInbox?: () => import("happy-desktop-state").HappyInboxStore | undefined;
    /** The reader's own conversation with a bot, made if they have none yet. */
    readonly botConversationEnsure?: (botId: string) => Promise<string | undefined>;
    /** Who is typing in a channel, and the reader's own typing, where the server relays it. */
    readonly typing?: (
        conversation: import("happy-desktop-state").HappyTypingConversation,
    ) => import("happy-desktop-state").HappyTypingStore | undefined;
    /** This connection's authenticated person's Surface membership preference. */
    readonly surfaceSettings?: () => import("happy-desktop-state").HappyAgentSurfaceSettingsStore;
    /** This Happy Agent's machine-wide instructions, as the settings window edits them. */
    readonly instructions?: HappyAgentInstructionsStore;
    /** This Happy Agent's machine-wide permission-review policy. */
    readonly securityPolicy?: HappyAgentSecurityPolicyStore;
    /** This Happy Agent's global write-only environment bundles. */
    readonly secrets?: () => HappyAgentSecretsStore;
    /** Happy Cloud's typed secret catalog; undefined on a Happy Agent daemon. */
    readonly clusterSecrets?: () => HappyAgentClusterSecretsStore | undefined;
    /**
     * Happy Cloud's access policies, as Settings › Policies reads and writes
     * them and as every page that marks what a policy decided reads them;
     * undefined on a Happy Agent daemon.
     */
    readonly policies?: () => import("happy-desktop-state").HappyAgentPoliciesStore | undefined;
    /**
     * What this Happy Agent's agents and people have published. A Happy Agent
     * that keeps none reports so through its catalog, and every surface that
     * would show artifacts stays away.
     */
    readonly spaces?: () => import("happy-desktop-state").HappyAgentSpaces | undefined;
    readonly artifacts?: HappyAgentArtifacts;
    /**
     * The reader's feed on this Happy Agent. A Happy Agent that keeps none
     * says so through each store's availability, and the Feed page says so.
     */
    readonly feed?: import("happy-desktop-state").HappyAgentFeed;
    /**
     * Agents' live activities on a Happy Cloud server. Each store says
     * through its availability whether the server keeps them
     * (`capabilities.activities`); absent or undefined elsewhere.
     */
    readonly activities?: () => import("happy-desktop-state").HappyAgentActivities | undefined;
    /**
     * The widgets of a Happy Cloud server, named live cards every member
     * sees; its availability says `capabilities.widgets`. Absent or undefined elsewhere.
     */
    readonly widgets?: () => import("happy-desktop-state").HappyAgentWidgets | undefined;
    /**
     * The team's memory on a Happy Cloud server, read only: its graph and each
     * entity's page. Absent or undefined elsewhere.
     */
    readonly teamMemory?: () => import("happy-desktop-state").HappyAgentMemory | undefined;
    /**
     * What agents opened on their computers for people to see, on a Happy
     * Cloud server: each store says through its availability whether the
     * server keeps them (`capabilities.previews`); absent or undefined elsewhere.
     */
    readonly previews?: () => import("happy-desktop-state").HappyAgentPreviews | undefined;
    /**
     * Automata on a Happy Cloud server: their status and visible chat, never
     * their transcript. The list says through its availability whether the
     * server has them; absent or undefined elsewhere.
     */
    readonly automata?: () => import("happy-desktop-state").HappyAgentAutomata | undefined;
    readonly conversationReads?: () =>
        | import("happy-desktop-state").HappyAgentConversationReadsStore
        | undefined;
    /** Whether a conversation or channel opens around one message (`capabilities.messageWindow`). */
    readonly messageWindowSupported?: () => boolean;
    readonly reactionsSupported?: () => boolean;
    /**
     * This Happy Agent's shared Surfaces, such as todo lists. A Happy Agent
     * without them says so through its catalog, and the sidebar offers none.
     */
    readonly surfaces?: HappyAgentSurfaces;
    /** Who else on the team is looking at the sessions and Surfaces this window shows. */
    readonly viewers?: HappyAgentViewers;
    /**
     * What this Happy Agent's search finds for the palette's query, to
     * fuse with what the palette finds itself. Absent, the palette's own
     * answer stands alone.
     */
    readonly search?: HappyAgentSearchStore;
}

export interface AppHappyAgentDirectorySnapshot {
    /**
     * The Happy Agent this window is addressing, as `happyAgentActivate` last recorded it. It
     * is the synchronous authority on which machine is on screen, for the
     * decisions that cannot be taken at render time — whether an agent's
     * contribution may still be performed when someone presses it. A host that
     * records no addressed Happy Agent supplies nothing here, and such a press is inert
     * rather than aimed at a guess.
     */
    readonly activeHappyAgentId?: string;
    readonly happyAgents: readonly AppHappyAgentEntry[];
}

/** The Happy Agents this window can address. */
export interface AppHappyAgentDirectoryStore {
    get(): AppHappyAgentDirectorySnapshot;
    subscribe(listener: () => void): () => void;
    /**
     * Records which Happy Agent the window is addressing. The URL decides it; the store
     * is told so that window-level events with no Happy Agent of their own — a URL handed
     * to the app to open — land in the workspace on screen.
     */
    happyAgentActivate(id: string): void;
    /**
     * Signs in again to a server whose entry says `signIn`. Absent on a host
     * that cannot, which leaves the sidebar pointing at Settings instead.
     */
    happyAgentSignIn?(id: string): void;
    /** Stops the sign-in whose browser is open for a server, back to wanting one. */
    happyAgentSignInCancel?(id: string): void;
    /**
     * Drops what this window holds for one Happy Agent and connects to it
     * afresh, leaving every other one alone. Absent on a host that cannot.
     */
    happyAgentReset?(id: string): void;
    /** Puts away an entry's `pictureFailure`. */
    pictureFailureDismiss?(id: string): void;
}

/**
 * What a development window calls itself: the worktree or branch it was built
 * from, and the checkout worth copying out of it. A packaged Happy supplies
 * none — the product has one identity and does not have to announce it.
 */
export interface AppBuildIdentity {
    readonly branch: string;
    readonly label: string;
    readonly path: string;
}

/** A conversation that can have a window of its own. */
type ChatWindowPlace =
    | {
          readonly kind: "chat";
          readonly happyAgentId: string;
          readonly groupId: string;
          readonly chatId: string;
      }
    | {
          readonly kind: "messagingChannel";
          readonly happyAgentId: string;
          readonly channelId: string;
      };

export interface AppHappyAgentViewProps {
    /** The host Happy Agent this window is an interface onto, and what it currently holds. */
    happyAgents: AppHappyAgentDirectoryStore;
    /**
     * This build's development identity, shown in the sidebar footer menu.
     * Absent in the packaged product, where there is nothing to tell apart.
     */
    buildIdentity?: AppBuildIdentity;
    /** What the host knows about this app, written into a bug report's context line. */
    bugReportHost?: AppBugReportHost;
    /** Live renderer diagnostics, supplied only by an explicitly debug-launched desktop window. */
    performance?: LivePerformanceStore;
    /** The console mark's source; absent from production builds. */
    consoleWatch?: ConsoleWatchStore;
    /** Which Happy Agent the URL addresses; its projects and sessions fill the window. */
    happyAgentId: string;
    /**
     * Present in a window that shows one conversation and nothing else: no
     * sidebar, the conversation's name on its title band, and Cmd-W closing
     * the window rather than archiving or leaving what it shows.
     */
    chatWindow?: { close(): void };
    /** Opens a conversation in a window of its own; absent where there are none. */
    onChatWindowOpen?(place: ChatWindowPlace): void;
    /** Theme selection behind the status bar's theme menu. */
    appearance: AppearanceStore;
    /** Which optional controls the status bar shows; the defaults when absent. */
    statusBar?: StatusBarStore;
    /** Whether subtask rows wear their unread dots; off when absent. */
    notifications?: DesktopNotificationsStore;
    /**
     * The window's own preferences, read here for where a clicked link goes
     * and for the palette's settings rows. A host that keeps none supplies
     * none, and the product defaults stand.
     */
    settings?: HappyAgentSettingsStore;
    /**
     * Whether this computer is held out of sleep, behind the footer's
     * keep-awake control. A host that cannot hold the machine awake supplies
     * none, and the footer shows no control rather than one wired to nothing.
     */
    keepAwake?: KeepAwakeStore;
    /**
     * The shell's leave for a voice call to use the microphone. The browser
     * supplies none, and its own permission prompt answers.
     */
    callMicrophone?: CallMicrophoneAccess;
    /**
     * Where this surface is running. In the Electron shell the window has no
     * native title bar, so the shell owns the traffic-light inset and the drag
     * lanes and the sidebar heading gives its space up to them; the browser
     * development mode keeps the ordinary branded heading.
     */
    platform?: "desktop" | "web";
    /**
     * The window's own chrome. Entering macOS full screen takes the traffic
     * lights away, so the lane reserved for them closes with them and the sidebar
     * toggle returns to the window's left edge. The browser shell supplies no
     * such store and stays windowed.
     */
    windowState?: HappyAgentWindowStore;
    /**
     * Where this window remembers the order the reader arranged its pinned rows
     * in. A host that keeps no such record supplies none, and the rows stay in
     * the order the window offers them rather than being arrangeable into an
     * order the next launch would forget.
     */
    navigationOrder?: HappyAgentNavigationOrderStore;
    /**
     * Where this window remembers which projects and folders the reader folded
     * shut. A host that keeps no such record supplies none, and every row stays
     * open rather than offering a fold the next launch would forget.
     */
    sidebarCollapse?: HappyAgentSidebarCollapseStore;
    /**
     * Which bots the reader muted or hid, per connection. A host that keeps no
     * such record supplies none, and the bot rows offer neither.
     */
    attention?: HappyAgentAttentionStore;
    /**
     * Whether this window's left side — the sidebar and the connection rail
     * beside it — is folded away. It belongs to the window, so every
     * connection reads and writes the same fold. A host that supplies none
     * leaves the fold to this view alone.
     */
    sidebarVisibility?: HappyAgentSidebarVisibilityStore;
    /**
     * Whether this window offers the features that are not finished yet. A host
     * that remembers no such choice supplies none, and they stay withheld.
     */
    experiments?: ExperimentsStore;
    /**
     * Whether the sidebar leaves every Projects section out. A host that
     * remembers no such choice supplies none, and the projects stay listed.
     */
    projectsVisibility?: ProjectsVisibilityStore;
    gptLive?: GptLiveStore;
    /**
     * Whether running session, project, and workspace titles shimmer. A host
     * without this preference uses the current product default.
     */
    titleShimmer?: TitleShimmerStore;
    /**
     * What the command palette is showing and asking. A host that supplies none
     * has no palette, and Command-K does nothing rather than opening a surface
     * whose query nothing is keeping.
     */
    commandPalette?: CommandPaletteStore;
    /** Native or hosted-renderer update projected by the desktop host. */
    update?: AppHappyAgentUpdate;
    /** Applies the ready update. Absent in a plain browser surface. */
    onUpdateApply?: () => void;
    /**
     * The machine-local Happy Agent, supplied only by the native desktop shell.
     * The sidebar reads it to offer a downloaded agent update; a browser surface
     * manages no agent and is given none.
     */
    daemon?: AppHappyAgentDaemonStore;
    /**
     * The local Happy Agent update in progress, supplied with `daemon`. While it
     * runs, the footer shows its card instead of the update offer.
     */
    agentUpdate?: AppHappyAgentUpdateStore;
    /** Compact notes for the local Happy Agent update on offer. */
    agentReleaseNotes?: AppHappyAgentReleaseNotesStore;
    /**
     * The local Happy Agent out of reach, supplied with `daemon`. The footer
     * says so beside its work while everything else keeps working.
     */
    agentOutage?: AppHappyAgentOutageStore;
    /**
     * News said once on the footer's row, such as a Happy Cloud server let off
     * its waitlist. A refused sidebar act, said in the same place, goes first.
     */
    sidebarAnnouncement?: AppSidebarAnnouncementStore;
    /** Native page renderer supplied only by the packaged Electron host. */
    browserContent?: BrowserContentRenderer;
    /**
     * Renders one HTML workspace file as a page. Supplied only by a host with an
     * engine to run it in; without one an HTML file opens as its source.
     */
    htmlPreview?: HtmlPreviewRenderer;
    /**
     * Shows an HTML artifact served as a site of its own. Supplied only by a host
     * with an isolated guest for it; without one an HTML artifact is a static
     * preview.
     */
    artifactPage?: HtmlPreviewRenderer;
    /**
     * Shows one workspace picture or recording in a window of the host's own.
     * Supplied only by a host that has such a window; without one the file stays
     * in place.
     */
    mediaWindow?: MediaWindowOpener;
    /**
     * Opens one web address in the machine's own browser rather than in an
     * embedded tab. Supplied only by a host that can ask its shell to; without
     * one the address opens the way any link from this window does.
     */
    onExternalLinkOpen?(url: string): void;
    /**
     * Opens a Happy link the reader followed outside a message, such as in a
     * shared document, as the same link in a message opens. Absent, such a
     * link opens nowhere.
     */
    onHappyLinkOpen?(url: string): void;
    /**
     * The addressed group — a project or one of its worktrees — and conversation,
     * read from the route by the caller. This surface never decides what is
     * shown; it renders the addressed group's sessions and asks for a different
     * address through `onChatSelect`.
     */
    groupId?: string;
    chatId?: string;
    /**
     * Addresses a Happy Agent, a group in it, and optionally one of that group's
     * sessions; no group means that Happy Agent's list.
     */
    onChatSelect(
        happyAgentId: string,
        groupId: string | undefined,
        chatId?: string,
        replace?: boolean,
    ): void;
    /** Removes an archived session's dead destinations from Back/Forward history. */
    onChatClose?(
        happyAgentId: string,
        groupId: string,
        chatId: string,
        fallbackChatId?: string,
    ): boolean;
    /** Removes every history visit to a file tab that the reader closed. */
    onFileClose(happyAgentId: string, groupId: string, path: string): void;
    /** Closes a group on screen and drops it from Back/Forward history. */
    onGroupClose?(happyAgentId: string, groupId: string): void;
    /**
     * Closes the place on screen that is not a group, such as a channel, a
     * Happy Space or a page, and drops every visit to it from Back/Forward
     * history, as when its sidebar entry was closed.
     */
    onPlaceClose?(): void;
    /**
     * Addresses a file tab over the session currently visible in its workspace.
     * An absent chat is the empty-workspace form of the same destination.
     */
    onFileSelect(
        happyAgentId: string,
        groupId: string,
        chatId: string | undefined,
        path: string,
        kind: HappyAgentFileTabKind,
        replace?: boolean,
    ): void;
    /** Opens the local settings destination from the pinned sidebar footer. */
    onSettingsOpen(): void;
    /**
     * Back and forward through the places this window showed, drawn at the end
     * of the sidebar band. Absent where the host keeps no such stack.
     */
    navigationHistory?: {
        readonly canGoBack: boolean;
        readonly canGoForward: boolean;
        readonly onBack: () => void;
        readonly onForward: () => void;
    };
    /**
     * Where the reader is inside the workspace on screen: the pane with focus
     * and the peek over main, kept by the window's stack so Back walks them.
     * Absent where no stack keeps it, which keeps one of this view's own.
     */
    workspacePlace?: HappyAgentWorkspacePlaceStore;
    /**
     * Opens one settings category by id, as the palette's settings rows name
     * them. Absent in a host whose settings surface has no sections of its own.
     */
    onSettingsSectionOpen?(section: string): void;
    /**
     * Opens Settings › Browser, from the gear on a browser tab. Absent in a
     * host that keeps no browser profile of the person's own to manage.
     */
    onBrowserSettingsOpen?(): void;
    /** Opens one Happy Cloud computer's system monitor inside Settings › Compute. */
    onComputerMonitorOpen?(computerId: string): void;
    /** Whether the URL addresses the naming surface for a new bot. */
    botCreateOpen?: boolean;
    /** Addresses that surface on one machine. Absent in a host with nowhere to put it. */
    onBotCreateOpen?(happyAgentId: string): void;
    /** Whether the URL addresses the surface for a new task. */
    taskCreateOpen?: boolean;
    /** Addresses that surface on one machine. Absent in a host with nowhere to put it. */
    onTaskCreateOpen?(happyAgentId: string): void;
    /** Whether the URL addresses the surface a bug report is made on. */
    bugReportCreateOpen?: boolean;
    /** Addresses that surface on one machine. Absent in a host with nowhere to put it. */
    onBugReportCreateOpen?(happyAgentId: string): void;
    /** Whether the URL addresses the addressed Happy Agent's inbox of agent questions. */
    inboxOpen?: boolean;
    /** Addresses that inbox. */
    onInboxOpen?(): void;
    /** Whether the URL addresses the addressed Happy Agent's artifacts. */
    artifactsOpen?: boolean;
    spacesOpen?: boolean;
    spaceId?: string;
    spacePreview?: boolean;
    onSpacesOpen?(happyAgentId: string): void;
    onSpaceOpen?(happyAgentId: string, spaceId: string, preview: boolean): void;
    /** The artifact the URL opens in the viewer, within those artifacts. */
    artifactId?: string;
    /** Addresses the addressed Happy Agent's artifacts. */
    onArtifactsOpen?(): void;
    /** Addresses one artifact on one Happy Agent. */
    onArtifactOpen?(happyAgentId: string, artifactId: string): void;
    /** Addresses one plugin of this window's Happy Agent, in Settings › Plugins. */
    onPluginOpen?(pluginId: string): void;
    /** Whether the URL addresses the handbook of the addressed Happy Cloud server. */
    handbookOpen?: boolean;
    /** The handbook page the URL opens; its home when none is named. */
    handbookItemId?: string;
    /** Addresses one server's handbook, or one page in it. */
    onHandbookOpen?(happyAgentId: string, itemId?: string): void;
    /** Whether the URL addresses the memory viewer of the addressed Happy Cloud server. */
    memoryOpen?: boolean;
    /** The memory entity the URL selects in that viewer. */
    memoryEntityId?: string;
    /** Addresses one server's memory viewer, with one entity selected. */
    onMemoryOpen?(happyAgentId: string, entityId?: string): void;
    /** Whether the URL addresses the Files page, every vault of the addressed Happy Cloud server. */
    filesOpen?: boolean;
    /** The vault the URL opens on that page. */
    filesVaultId?: string;
    /** Addresses one server's Files page, with one vault open, on one of its folders or files. */
    onFilesOpen?(happyAgentId: string, surfaceId?: string, itemId?: string): void;
    /** Whether the URL addresses the addressed Happy Cloud server's pipelines. */
    pipelinesOpen?: boolean;
    /** The pipeline the URL opens, within those pipelines. */
    pipelineId?: string;
    /** Addresses one server's pipelines. */
    onPipelinesOpen?(happyAgentId: string): void;
    /** Addresses one pipeline on one server. */
    onPipelineOpen?(happyAgentId: string, pipelineId: string): void;
    /** The pipeline run the URL opens, within those pipelines. */
    pipelineRunId?: string;
    /** Addresses one pipeline run on one server. */
    onPipelineRunOpen?(happyAgentId: string, runId: string): void;
    /** Whether the URL addresses the Widgets page of the addressed Happy Cloud server. */
    widgetsOpen?: boolean;
    /** The widget the URL brings into view on that page. */
    widgetId?: string;
    /** Addresses one server's Widgets page, with one widget brought into view. */
    onWidgetsOpen?(happyAgentId: string, widgetId?: string): void;
    /** Whether the URL addresses every automation on the addressed Happy Cloud server. */
    automationsOpen?: boolean;
    /** Addresses one server's automations. */
    onAutomationsOpen?(happyAgentId: string): void;
    /** The automaton the URL opens on the addressed Happy Cloud server. */
    automatonId?: string;
    /** Addresses one automaton on one server. */
    onAutomatonOpen?(happyAgentId: string, automatonId: string): void;
    /** Leaves the open artifact for wherever it was opened from. */
    onArtifactClose?(happyAgentId: string): void;
    /** The person whose profile the URL opens, on the addressed Happy Agent. */
    userProfileId?: string;
    /** Addresses one person's profile on one Happy Agent. */
    onUserProfileOpen?(happyAgentId: string, userId: string): void;
    /** Whether the URL addresses the addressed Happy Agent's feed. */
    feedOpen?: boolean;
    /** Addresses that feed. */
    onFeedOpen?(): void;
    /** The shared Surface the URL opens, on the addressed Happy Agent. */
    surfaceId?: string;
    messagingChannelId?: string;
    onMessagingChannelOpen?(happyAgentId: string, channelId: HappyMessagingChannelId): void;
    /** Addresses one Surface on one Happy Agent. */
    onSurfaceOpen?(happyAgentId: string, surfaceId: string): void;
    /** The open Surface's shared chat, when the URL opens it beside the Surface. */
    surfaceChat?: { readonly groupId: string; readonly chatId: string };
    /**
     * Shows the Surface's shared chat beside it, at the conversation it is, or
     * hides it. Ignored once the reader has left that Surface, since the chat
     * is found in the background.
     */
    onSurfaceChatShow?(
        happyAgentId: string,
        surfaceId: string,
        chat: { readonly groupId: string; readonly chatId: string } | undefined,
    ): void;
    /** Whether the URL addresses the enrolled account's friends surface. */
    /** Addresses that friends surface. */
    /** Whether the URL addresses the component workbench, in a development build. */
    blueprintOpen?: boolean;
    /** Addresses the workbench. */
    onBlueprintOpen?(): void;
}

/**
 * What the tab strip needs about the addressed group, flattened so a project and
 * a worktree open the same way. `create` is what a new session in it takes: the
 * project's root, or the worktree's checkout and its id.
 */
interface OpenGroup {
    readonly id: HappyAgentGroupId;
    /** Bots and subtasks expose one pinned chat, regardless of their shared checkout. */
    readonly singleConversationId?: string;
    readonly name: string;
    /**
     * The catch-all project for sessions started outside any repository. It is
     * addressed as a place rather than as a path, so the surface names it by its
     * house glyph and never spells its `~` out.
     */
    readonly home: boolean;
    readonly conversations: HappyAgentProjectGroup["conversations"];
    readonly changes: NonNullable<HappyAgentProjectGroup["changes"]>;
    readonly changesStatus?: HappyAgentProjectGroup["changesStatus"];
    readonly create?: HappyAgentSessionCreateInput;
    /**
     * Where the open group's checkout is in its own life, for a worktree. A
     * project has none: it is a directory Happy Agent adopted rather than one it made,
     * so there is no moment at which it is being prepared.
     */
    readonly lifecycle?: HappyAgentGroupLifecycle;
    /** The checkout's path, so a notice about it can name the directory. */
    readonly path: string;
}

/** What the window reads when the host supplies no settings store: the product defaults, unchanging. */
const settingsStoreNone = happyAgentSettingsStoreCreate();
/**
 * What the footer reads when the host supplies no keep-awake store: a choice of
 * `off` that never changes. The constructor opens nothing, so one shared
 * instance costs nothing and keeps the hook order the same either way.
 */
const keepAwakeStoreNone = keepAwakeStoreCreate({ mode: "off" });

/**
 * The rows one project contributes: the project itself, then a nested row per
 * worktree that has work in it. A row is the project's name and its picture,
 * both the daemon's — derived from the git remote — so a reader recognizes a
 * repository at a glance. Its path is deliberately not here: it is long enough
 * to crowd out the name it is supposed to disambiguate, and the heading over the
 * open project states it in full. The home project is the exception both ways:
 * it has no remote to derive a picture from, and an "H" plaque would read as one
 * more repository, so it wears a house instead.
 */
/**
 * One bot's row.
 *
 * It is deliberately barer than a project's. A project row carries a `+`
 * because a project is a place work is started in, and a settings control
 * because a project has a name and a path someone chose. A bot has neither: the
 * daemon made its one conversation with it and no second one can ever be added,
 * so the row is the bot's face, its name, and whatever that one conversation is
 * doing — and nothing else to press.
 *
 * The row is top level like a project; active interactive subtasks nest under it.
 *
 * It is a `project` row in the sidebar's own vocabulary, and that is not a
 * hedge: that kind is how the sidebar draws a place work runs inside — an
 * avatar in the leading lane, the name shimmering while something is running,
 * a spinner in the trailing cell, and the unread dot on the face rather than at
 * the far edge. A bot is exactly that place. The `agent` kind is for a row that
 * *is* a correspondent rather than a place holding one, and it reports itself
 * in words instead, which left a bot saying "working" beside a column of
 * projects that spin.
 */
export function botSidebarItem(
    bot: HappyAgentBot,
    titleShimmerEnabled: boolean,
    muted: boolean,
): SidebarItem {
    return {
        id: bot.workspaceId,
        kind: "project",
        label: bot.name,
        labelShimmer: titleShimmerEnabled,
        initials: ownerInitials(bot.name),
        ...botFace(bot),
        ...sidebarActivity(bot.conversation.activity),
        ...sidebarUnread([bot.conversation]),
        ...(muted ? { muted: true } : {}),
    };
}

/**
 * What a row says is unread across the conversations it holds: only that
 * something is, and whether the reader was mentioned in any of it. How much is
 * never shown; the daemon's counts stay in the summaries.
 */
function sidebarUnread(
    conversations: readonly Pick<ConversationSummary, "unread" | "unreadMentioned">[],
): Pick<SidebarItem, "unread" | "unreadMentioned"> {
    const unread = conversations.filter((conversation) => conversation.unread === true);
    if (unread.length === 0) return {};
    const mentioned = unread.some((conversation) => conversation.unreadMentioned === true);
    return { unread: true, ...(mentioned ? { unreadMentioned: true } : {}) };
}

/**
 * A bot the host has been asked for and has not listed yet, as the row it is
 * about to become: the same id, name, and face, spinning in the accent colour
 * the way a worktree does while its checkout is prepared. Nothing is running
 * in it and nothing is unread, because there is nothing yet for either to be.
 */
export function botCreatingSidebarItem(
    bot: HappyAgentBotCreating,
    titleShimmerEnabled: boolean,
): SidebarItem {
    return {
        id: bot.workspaceId,
        kind: "project",
        label: bot.name,
        labelShimmer: titleShimmerEnabled,
        initials: ownerInitials(bot.name),
        placeholderSeed: bot.id,
        lifecycle: "creating",
        lifecycleLabel: t().app.rows.creating,
    };
}

/** What the badge over an archived task's chat says. */
function archiveStatusLabel(status: HappyAgentArchiveStatus): string {
    const words = t().app.rows;
    const labels: Readonly<Record<HappyAgentArchiveStatus, string>> = {
        archiving: words.archiving,
        restoring: words.restoring,
        archived: words.archived,
    };
    return labels[status];
}

/** The trailing lane a draft task's "Draft" mark stands in. */
const TASK_DRAFT_MARK_WIDTH = 32;

/**
 * A joined task as its row: a bot's row in every respect but the face, which
 * in a team is the owner's rather than the task's own — a task has none. The
 * owner's photo comes first, then the owner's placeholder, and a task nobody
 * owns wears the placeholder its own id picks, so it survives every rename
 * (`taskFace`).
 *
 * On Happy Cloud a task that works in repositories keeps its owner's face in
 * front and piles their photos behind it (`RepositoryStack`), and counts the
 * lines changed in all of them together.
 *
 * The trailing control leaves the task. Leaving is the reader's own act on
 * their own list and loses nothing — the task carries on for everyone else and
 * can be joined again — so it is the row's default; archiving, which ends the
 * task for everybody, waits in the row's menu for the people allowed to. A
 * draft is the reader's alone, so it says "Draft" and its control discards it.
 */
function taskSidebarItem(
    task: HappyAgentTask,
    titleShimmerEnabled: boolean,
    repositories: readonly RepositoryStackEntry[],
    changeStats: TaskChangeStats | undefined,
    /** Open in the window without being in the reader's list: there is nothing to leave. */
    visiting = false,
): SidebarItem {
    return {
        id: task.workspaceId,
        kind: "project",
        // A draft is a New Tab nobody has sent from: its name is a placeholder,
        // never stored, and its real title replaces it in the same box.
        ...(task.draft === true
            ? { label: t().app.newTabFlow.title, labelPlaceholder: true }
            : { label: task.name }),
        labelShimmer: titleShimmerEnabled,
        ...taskFace(task),
        ...(repositories.length > 0 ? { repositories } : {}),
        ...(changeStats ? { changeStats } : {}),
        // A draft says so in a lane of its own width, so the row keeps its
        // geometry when the first message publishes it and the mark goes.
        ...(task.draft === true
            ? { meta: t().app.rows.draft, trailingWidth: TASK_DRAFT_MARK_WIDTH }
            : {}),
        // A private task wears a lock after its name, whoever made it so.
        ...(task.private === true
            ? {
                  mark: {
                      icon: "lock" as const,
                      label: t().app.providers.private,
                      detail: t().app.rows.privateDetail,
                  },
              }
            : {}),
        ...(visiting
            ? {}
            : {
                  action: {
                      icon: "close" as const,
                      label:
                          task.draft === true
                              ? t().app.rows.discardDraft
                              : t().app.rows.leave({ name: task.name }),
                      reveal: "hover" as const,
                  },
              }),
        ...sidebarActivity(task.conversation.activity),
        ...sidebarUnread([task.conversation]),
    };
}

/**
 * The reader's joined tasks, with the task open in the window first while it
 * is not one of them: wherever it was opened from, it is in the sidebar, at
 * the top of Recent where joining it puts it.
 */
function tasksShown(happyAgent: {
    readonly tasks?: readonly HappyAgentTask[];
    readonly taskVisiting?: HappyAgentTask;
}): readonly HappyAgentTask[] {
    const tasks = happyAgent.tasks ?? [];
    const visiting = happyAgent.taskVisiting;
    return visiting === undefined || tasks.some((task) => task.id === visiting.id)
        ? tasks
        : [visiting, ...tasks];
}

/**
 * How a server's subtasks stand in the sidebar: left out, as the reader's
 * account asks by default, or nested under their roots with or without their
 * unread dots.
 */
type SubtaskRows = "hidden" | "shown" | "unread";

/**
 * A root's subtasks as rows nested under it. A subtask wears its unread dot
 * only while the reader has asked for subtask dots in Settings; otherwise its
 * news waits in the chat, and only top-level rows are marked.
 */
function botSubtaskSidebarItems(
    tasks: readonly HappyAgentBotSubtask[],
    projects: readonly HappyAgentProjectGroup[],
    titleShimmerEnabled: boolean,
    subtasks: SubtaskRows,
    depth = 1,
    /** What the server said about repositories, so a subtask scoped to one wears its photo. */
    repositories?: TaskRepositories,
    /** The repositories of the joined task these subtasks are under, if they are under one. */
    taskListed?: readonly HappyAgentTaskRepository[],
): SidebarItem[] {
    // The reader keeps subtasks out of the sidebar: they stay in their task, in search and in links.
    if (subtasks === "hidden") return [];
    return tasks.flatMap((task) => {
        const project = projects.find((candidate) =>
            candidate.worktrees.some((worktree) => worktree.id === task.workspaceId),
        );
        // A task working in a worktree of its own is that worktree's row: the
        // Projects section leaves the worktree out, so its delta and its phase
        // are said here. A task sharing its bot's folder has no checkout of its
        // own and so no delta to report.
        const worktree = project?.worktrees.find((entry) => entry.id === task.workspaceId);
        const scoped = subtaskRepositoryStack(repositories, taskListed, task);
        // A task in the cloud has no worktree here: it counts the lines its
        // own checkouts changed.
        const cloudChanges = worktree ? undefined : subtaskChangeStats(taskListed, task);
        return [
            {
                id: task.conversation.id,
                kind: "workspace" as const,
                depth,
                label: task.conversation.title,
                labelShimmer: titleShimmerEnabled,
                ...(scoped.length > 0 ? { repositories: scoped } : {}),
                ...(project
                    ? {
                          contextAvatars: [
                              {
                                  id: project.id,
                                  label: `Project: ${project.name}`,
                                  initials: project.name.slice(0, 1).toUpperCase(),
                                  placeholderSeed: project.id,
                                  ...(project.kind === "home" ? { icon: "home" as const } : {}),
                                  ...(project.avatar ? { imageUrl: project.avatar.url } : {}),
                              },
                          ],
                      }
                    : {}),
                ...(worktree ? sidebarLifecycle(worktree.lifecycle) : {}),
                ...sidebarActivity(task.conversation.activity),
                ...(subtasks === "unread" ? sidebarUnread([task.conversation]) : {}),
                ...((worktree?.addedLines ?? 0) > 0 || (worktree?.deletedLines ?? 0) > 0
                    ? {
                          changeStats: {
                              added: worktree?.addedLines ?? 0,
                              deleted: worktree?.deletedLines ?? 0,
                          },
                      }
                    : cloudChanges
                      ? { changeStats: cloudChanges }
                      : {}),
            },
            ...botSubtaskSidebarItems(
                task.subtasks,
                projects,
                titleShimmerEnabled,
                subtasks,
                depth + 1,
                repositories,
                taskListed,
            ),
        ];
    });
}

function sidebarItems(
    { project, worktrees }: HappyAgentSidebarProject,
    titleShimmerEnabled: boolean,
): SidebarItem[] {
    const projectHasLineChanges = (project.addedLines ?? 0) > 0 || (project.deletedLines ?? 0) > 0;
    // The shared sidebar tree already leaves out a worktree a bot's or task's
    // subtask works in: it is listed once, as that subtask under its root. The
    // project's own delta is its root checkout's and stays.
    return [
        {
            id: project.id,
            kind: "project",
            label: project.name,
            labelShimmer: titleShimmerEnabled,
            initials: project.name.slice(0, 1).toUpperCase(),
            placeholderSeed: project.id,
            ...(project.kind === "home" ? { icon: "home" as const, tint: "blue" as const } : {}),
            ...(project.avatar ? { imageUrl: project.avatar.url } : {}),
            // The + always waits for hover, so a project at rest ends with its
            // delta on the same column as every other row and nothing is
            // holding a place open for a control the reader is not reaching for.
            action: {
                disabled: project.lifecycle.phase !== "ready",
                icon: "plus" as const,
                label: t().app.rows.newWorkspaceIn({ name: project.name }),
                reveal: "hover" as const,
            },
            ...sidebarLifecycle(project.lifecycle),
            // Settings waits for hover beside the +, both laid over the lane
            // rather than placed in it. The home project is left out — its name
            // and its path are the machine's, so there is nothing there for the
            // reader to set.
            ...(project.kind === "home"
                ? {}
                : {
                      secondaryAction: {
                          icon: "settings" as const,
                          label: t().app.rows.settingsFor({ name: project.name }),
                          reveal: "hover" as const,
                      },
                  }),
            // A row only carries a status while one of its sessions is live.
            // Waiting is the low-priority modifier: any session doing real work
            // makes the row spin, and only an all-waiting row wears the clock.
            ...sidebarActivity(project.activity),
            ...sidebarUnread(project.conversations),
            ...(projectHasLineChanges
                ? {
                      changeStats: {
                          added: project.addedLines ?? 0,
                          deleted: project.deletedLines ?? 0,
                      },
                  }
                : {}),
        },
        ...worktrees.map((worktree) => ({
            id: worktree.id,
            kind: "workspace" as const,
            depth: 1,
            label: worktree.name,
            labelShimmer: titleShimmerEnabled,
            // Archiving throws away a checkout, so it stays out of sight until
            // the reader is actually on the row.
            action: {
                icon: "archive" as const,
                label: t().app.rows.archiveNamed({ name: worktree.name }),
                reveal: "hover" as const,
            },
            // A worktree whose checkout is still being made, could not be made,
            // or is no longer there says so on the row: the reader is looking at
            // a place they may be about to send work into.
            ...sidebarLifecycle(worktree.lifecycle),
            ...sidebarActivity(worktree.activity),
            ...sidebarUnread(worktree.conversations),
            ...((worktree.addedLines ?? 0) > 0 || (worktree.deletedLines ?? 0) > 0
                ? {
                      changeStats: {
                          added: worktree.addedLines ?? 0,
                          deleted: worktree.deletedLines ?? 0,
                      },
                  }
                : {}),
        })),
    ];
}

/**
 * The status a row wears for what its sessions are doing. An open question
 * outranks everything and a scheduled wait is the low-priority modifier, both
 * already decided by the activity rollup; each maps to its own static mark so
 * neither claims, with a spinner, that work is happening.
 */
function sidebarActivity(
    activity: "running" | "awaitingInput" | "waiting" | "idle",
): Pick<SidebarItem, "status"> {
    if (activity === "awaitingInput") return { status: "awaitingInput" };
    if (activity === "running") return { status: "working" };
    if (activity === "waiting") return { status: "waiting" };
    return {};
}

/**
 * The row treatment one worktree phase asks for, as `SidebarItem` names them.
 *
 * A ready worktree contributes nothing: it is an ordinary row, and the row is
 * then free to report the work happening inside it. The other three replace that
 * report, because a place that does not exist yet has nothing running in it and
 * a place that has gone is not somewhere to send work.
 */
function sidebarLifecycle(
    lifecycle: HappyAgentGroupLifecycle,
): Pick<SidebarItem, "lifecycle" | "lifecycleLabel"> {
    if (lifecycle.phase === "creating")
        return { lifecycle: "creating", lifecycleLabel: t().app.rows.creating };
    if (lifecycle.phase === "failed")
        return { lifecycle: "failed", lifecycleLabel: t().app.rows.failed };
    if (lifecycle.phase === "missing")
        return { lifecycle: "unavailable", lifecycleLabel: t().app.rows.missing };
    return {};
}

/**
 * The phase a screen showing this worktree has to interrupt the reader with.
 *
 * A ready worktree and a project both answer `undefined`: the place is simply
 * there, and a notice saying so would sit permanently over every screen in the
 * application. The notice's own type leaves `ready` out for the same reason.
 */
function workspaceLifecyclePhase(
    lifecycle: HappyAgentGroupLifecycle | undefined,
): WorkspaceLifecyclePhase | undefined {
    if (lifecycle === undefined || lifecycle.phase === "ready") return undefined;
    return lifecycle.phase;
}

/** The row action ids the sidebar's context menu dispatches back to this surface. */
const ROW_MENU_ARCHIVE = "archive";
/** Edits the existing sidebar label without changing the row's layout. */
const ROW_MENU_RENAME = "rename";
const ROW_MENU_SETTINGS = "settings";
/** Opens a Happy Cloud bot's name, picture, and instructions. */
const ROW_MENU_BOT_SETTINGS = "bot-settings";
const ROW_MENU_BOT_PICTURE_CHANGE = "bot-picture-change";
const ROW_MENU_BOT_PICTURE_REMOVE = "bot-picture-remove";
/** Opens the Chief of Staff with an unsent draft asking it to change the bot. */
const ROW_MENU_BOT_PICTURE_ASK = "bot-picture-ask";
const ROW_MENU_BOT_RENAME_ASK = "bot-rename-ask";
/**
 * Starts another session in the row's project or worktree. The tab strip's
 * "+" does the same, but a workspace of one chat leaves its strip out, and
 * with it the only other place a pointer could ask for one.
 */
const ROW_MENU_SESSION_CREATE = "session-create";
/** Takes a task off the reader's own list; it carries on for everyone else. */
const ROW_MENU_LEAVE = "leave";
/**
 * Gives a task, a Happy Space, or a channel an icon of its own, or takes it
 * away, on a server that keeps them (`HappyAgentEntityAvatarsStore`).
 */
const ROW_MENU_ICON_CHANGE = "icon-change";
const ROW_MENU_ICON_REMOVE = "icon-remove";

/** What a row offers about its own icon: a new one, and taking away the one it wears. */
function iconMenuItems(set: boolean): MenuItem[] {
    return [
        { kind: "item", id: ROW_MENU_ICON_CHANGE, label: t().app.menu.changeIcon, icon: "image" },
        ...(set
            ? ([
                  {
                      kind: "item",
                      id: ROW_MENU_ICON_REMOVE,
                      label: t().app.menu.removeIcon,
                      icon: "close",
                  },
              ] as const)
            : []),
    ];
}
/** Mutes or unmutes a bot: its unread stops counting anywhere but its own row. */
const ROW_MENU_MUTE = "mute";
/** Takes a bot out of the sidebar; the Bots heading lists it to bring it back. */
const ROW_MENU_HIDE = "hide";
/** The Bots heading's menu of hidden bots: one row per bot, and one for all of them. */
const BOTS_MENU_SHOW_PREFIX = "show:";
const BOTS_MENU_SHOW_ALL = "show-all";
/** Puts the bot, task, or session a row or tab stands for on the clipboard, as its share link. */
const MENU_AGENT_LINK_COPY = "agent-link-copy";
/** Opens the conversation a row or tab stands for in a window of its own. */
const MENU_CHAT_WINDOW_OPEN = "chat-window-open";
/**
 * How a task's header controls stand out from the chat scrolled under them:
 * filled capsules, or the chat's own surface feathered out around them.
 */
const TASK_HEADER_PILL: HeaderPillAppearance = "capsule";

/** Where a Happy Agent's links go when they leave the app. */
interface LinkHome {
    readonly instanceId?: string | undefined;
    readonly webOrigin?: string | undefined;
}

/**
 * The link someone with access to the same thing is given to open it. On a
 * Happy Cloud server, a plain link into its web app,
 * `https://<name>.happybases.com/agents/<agentId>`. Anywhere else, the
 * instance link `happy://<instanceId>/agents/<agentId>`, carried by a
 * link.happy.page share link that says what an agent is. A daemon that
 * reports no instance has no link that leaves the app, so it is offered
 * nothing.
 */
function shareLink(home: LinkHome, internal: string, as?: AgentNoun): string | undefined {
    if (home.webOrigin !== undefined) return happyCloudWebLinkFormat(home.webOrigin, internal);
    if (home.instanceId === undefined) return undefined;
    return happyShareLinkFormat(happyExternalLinkFormat(home.instanceId, internal), as);
}

function agentLink(home: LinkHome, agentId: string, noun: AgentNoun): string | undefined {
    return shareLink(home, `happy://agents/${agentId}`, noun);
}

/**
 * What the reader calls the agent a conversation is, as its row or tab names
 * it: a bot, a task, a bot's or task's subtask, a subagent another session
 * runs, or a project's session. The share link says it too.
 */
type AgentNoun = HappyShareLinkRole;

function agentNounOf(
    bots: readonly HappyAgentBot[],
    tasks: readonly HappyAgentTask[],
    conversationId: string,
    /** The conversation is run by another session rather than listed in this group. */
    delegated: boolean,
): AgentNoun {
    if (bots.some((bot) => bot.conversation.id === conversationId)) return "bot";
    if (tasks.some((task) => task.conversation.id === conversationId)) return "task";
    if (
        happyAgentBotSubtasks([...bots, ...tasks]).some(
            (subtask) => subtask.conversation.id === conversationId,
        )
    )
        return "subtask";
    return delegated ? "subagent" : "session";
}

function agentLinkCopyMenuItem(noun: AgentNoun): MenuItem {
    return {
        kind: "item",
        id: MENU_AGENT_LINK_COPY,
        label: t().app.menu.copyLinkTo({ noun }),
        icon: "link",
    };
}

function chatWindowOpenMenuItem(): MenuItem {
    return {
        kind: "item",
        id: MENU_CHAT_WINDOW_OPEN,
        label: t().app.menu.openInNewWindow,
        icon: "open-external",
    };
}

/**
 * The agent a sidebar row stands for: a bot's, a task's, or a subtask's one
 * conversation, whose id is the daemon's agent id. A project or a workspace
 * holds any number of them and stands for none.
 */
function rowAgentId(
    bots: readonly HappyAgentBot[],
    tasks: readonly HappyAgentTask[],
    rowId: string,
): string | undefined {
    const subtask = happyAgentBotSubtasks([...bots, ...tasks]).find(
        (entry) => entry.conversation.id === rowId,
    );
    if (subtask) return subtask.conversation.id;
    return (
        tasks.find((entry) => entry.workspaceId === rowId) ??
        bots.find((entry) => entry.workspaceId === rowId)
    )?.conversation.id;
}

/**
 * What a bot row offers about its own news. Both acts are this window's own
 * record rather than anything asked of the machine, so they are offered
 * whether or not the machine is answering.
 */
function botAttentionMenuItems(attention: HappyAgentBotAttention): MenuItem[] {
    return [
        {
            kind: "item",
            id: ROW_MENU_MUTE,
            label: attention === "muted" ? t().app.menu.unmuteBot : t().app.menu.muteBot,
            icon: "bell",
        },
        {
            kind: "item",
            id: ROW_MENU_HIDE,
            label: t().app.messaging.hideFromSidebar,
            icon: "eye-off",
        },
    ];
}

/**
 * Whether the reader is offered a new bot on this Happy Agent. Happy Cloud's
 * bots are made by its admin bot, so a person there is offered none.
 */
function happyAgentBotCreateOffered(happyAgent: AppHappyAgentEntry | undefined): boolean {
    return happyAgent?.happyCloud !== true;
}

/**
 * The context menu one sidebar row offers. Archiving is a menu action rather
 * than a visible control because it takes the row and its running work out of
 * the window. A bot keeps its dedicated folder for a later restore; archiving a
 * project closes its conversations and removes every one of its worktree
 * checkouts. The home project is left out — it is the machine's default place
 * rather than a repository the reader adopted, so hiding it would only bring it
 * straight back the next time a session starts there.
 */
export function rowMenuItems(
    projects: readonly HappyAgentProjectGroup[],
    bots: readonly HappyAgentBot[],
    tasks: readonly HappyAgentTask[],
    item: SidebarItem,
    /** Whether the Happy Agent renames tasks; one from before that cannot. */
    taskRenamable: boolean,
    /**
     * What a bot's news does, for the bot row being asked about. Absent where
     * the window keeps no such record, and the row offers neither act.
     */
    botAttention: ((bot: HappyAgentBot) => HappyAgentBotAttention) | undefined,
    /** Whether this server keeps its Chief of Staff for good, as Happy Cloud does. */
    chiefOfStaffKept: boolean,
    /**
     * Whether a task may be given an icon of its own here. Offered to anyone in
     * it; the server refuses whoever may not, and says why.
     */
    taskIconOffered = false,
): MenuItem[] {
    // A subtask's title is the daemon's to write, so archiving is all its row
    // offers. The task stops and leaves its bot; its history and its worktree
    // stay, and the worktree is listed under its project again.
    if (happyAgentBotSubtasks([...bots, ...tasks]).some((task) => task.conversation.id === item.id))
        return [
            {
                kind: "item",
                id: ROW_MENU_ARCHIVE,
                label: t().app.menu.archiveSubtask,
                icon: "archive",
                danger: true,
            },
        ];
    // Leaving is a task's ordinary way off the list and is always offered.
    // Archiving ends it for every member, so it is offered only to the people
    // the host says may do that — its owner and the team's owner.
    const task = tasks.find((entry) => entry.workspaceId === item.id);
    // A draft is the reader's alone: there is nobody to leave it to, so it is
    // discarded rather than left, which archives it.
    if (task?.draft === true)
        return [
            ...(taskRenamable
                ? ([
                      {
                          kind: "item",
                          id: ROW_MENU_RENAME,
                          label: t().app.menu.renameTask,
                          icon: "edit",
                      },
                      { kind: "separator" },
                  ] as const)
                : []),
            {
                kind: "item",
                id: ROW_MENU_ARCHIVE,
                label: t().app.menu.discardDraft,
                icon: "archive",
                danger: true,
            },
        ];
    if (task)
        return [
            ...(taskRenamable
                ? ([
                      {
                          kind: "item",
                          id: ROW_MENU_RENAME,
                          label: t().app.menu.renameTask,
                          icon: "edit",
                      },
                  ] as const)
                : []),
            ...(taskIconOffered ? iconMenuItems(task.avatar !== undefined) : []),
            { kind: "item", id: ROW_MENU_LEAVE, label: t().app.menu.leaveTask, icon: "close" },
            ...(task.canArchive
                ? ([
                      { kind: "separator" },
                      {
                          kind: "item",
                          id: ROW_MENU_ARCHIVE,
                          label: t().app.menu.archiveTask,
                          icon: "archive",
                          danger: true,
                      },
                  ] as const)
                : []),
        ];
    const bot = bots.find((candidate) => candidate.workspaceId === item.id);
    if (bot) {
        // A bot Happy Cloud places is changed only where the host says the
        // reader may change it: its name and picture where they may rename it,
        // its settings (instructions too) where they may edit it, and an admin
        // bot such as the Chief of Staff offers no edits at all. None is
        // archived from here; Happy Cloud's bots are the admin bot's to make
        // and end. A Happy Agent daemon's bot, which has no kind, can always be
        // renamed and given a new face, and Happy Cloud's Chief of Staff from
        // before kinds too, but never archived.
        const placed = bot.kind !== undefined;
        const archivable = !placed && !(chiefOfStaffKept && bot.systemKey === "chief_of_staff");
        // Whoever may rename a bot may change or take away its picture too;
        // Happy Cloud says so with `canRename`.
        const renamable = placed ? bot.canRename === true : true;
        // Asking needs a Chief of Staff whose draft the reader can write.
        const chief = bots.find((candidate) => candidate.systemKey === "chief_of_staff");
        const groups: MenuItem[][] = [
            [
                ...(renamable
                    ? ([
                          {
                              kind: "item",
                              id: ROW_MENU_RENAME,
                              label: t().app.menu.renameBot,
                              icon: "edit",
                          },
                          {
                              kind: "item",
                              id: ROW_MENU_BOT_PICTURE_CHANGE,
                              label: t().app.menu.changePicture,
                              icon: "image",
                          },
                          ...(bot.avatar === undefined
                              ? []
                              : ([
                                    {
                                        kind: "item",
                                        id: ROW_MENU_BOT_PICTURE_REMOVE,
                                        label: t().app.menu.removePicture,
                                        icon: "close",
                                    },
                                ] as const)),
                      ] as const)
                    : []),
                // Offered on every bot, whoever may change it directly: the
                // Chief of Staff can make a picture, and refuses where policy
                // forbids the change.
                ...(chief === undefined
                    ? []
                    : ([
                          {
                              kind: "item",
                              id: ROW_MENU_BOT_PICTURE_ASK,
                              label: t().app.botAsk.picture({ name: chief.name }),
                              icon: "image",
                          },
                          {
                              kind: "item",
                              id: ROW_MENU_BOT_RENAME_ASK,
                              label: t().app.botAsk.rename({ name: chief.name }),
                              icon: "edit",
                          },
                      ] as const)),
                ...(bot.kind === "personal" && bot.editable === true
                    ? ([
                          {
                              kind: "item",
                              id: ROW_MENU_BOT_SETTINGS,
                              label: t().app.menu.botSettings,
                              icon: "settings",
                          },
                      ] as const)
                    : []),
            ],
            botAttention ? botAttentionMenuItems(botAttention(bot)) : [],
            archivable
                ? [
                      {
                          kind: "item",
                          id: ROW_MENU_ARCHIVE,
                          label: t().app.menu.archiveBot,
                          icon: "archive",
                          danger: true,
                      },
                  ]
                : [],
        ];
        return groups
            .filter((group) => group.length > 0)
            .flatMap((group, index) => (index === 0 ? group : [{ kind: "separator" }, ...group]));
    }
    const owner = rowOwnerFind(projects, item.id);
    if (!owner) return [];
    // Disabled wherever the strip's "+" is: a checkout still being prepared
    // takes no second session, and one that failed, is going, or lost its
    // folder takes none.
    const sessionCreate: MenuItem = {
        kind: "item",
        id: ROW_MENU_SESSION_CREATE,
        label: t().app.menu.newSession,
        icon: "plus",
        ...(rowSessionCreateRefused(owner) ? { disabled: true } : {}),
    };
    if (owner.worktreeId)
        return [
            sessionCreate,
            { kind: "separator" },
            {
                kind: "item",
                id: ROW_MENU_RENAME,
                label: t().app.menu.renameWorkspace,
                icon: "edit",
            },
            { kind: "separator" },
            {
                kind: "item",
                id: ROW_MENU_ARCHIVE,
                label: t().app.menu.archiveWorkspace,
                icon: "archive",
                danger: true,
            },
        ];
    // The home project's name is the machine's, not the reader's to set, so it
    // offers neither renaming nor archiving.
    if (owner.project.kind === "home") return [sessionCreate];
    return [
        sessionCreate,
        { kind: "separator" },
        { kind: "item", id: ROW_MENU_RENAME, label: t().app.menu.renameProject, icon: "edit" },
        {
            kind: "item",
            id: ROW_MENU_SETTINGS,
            label: t().app.menu.projectSettings,
            icon: "settings",
        },
        { kind: "separator" },
        {
            kind: "item",
            id: ROW_MENU_ARCHIVE,
            label: t().app.menu.archiveProject,
            icon: "archive",
            danger: true,
        },
    ];
}

/**
 * The two regions a tab can be moved between, named once so the strip that
 * offers the move and the region that accepts it cannot drift apart.
 */
const TRANSFER_ZONE_MAIN = "happy-agent-main";
const TRANSFER_ZONE_PANEL = "happy-agent-panel";

/** Where a tab in the panel's strip can go: the main content, to its leading side. */
function panelTransferTargets(): readonly TabTransferTarget[] {
    return [{ zone: TRANSFER_ZONE_MAIN, label: t().app.tabs.mainContent, side: "leading" }];
}

/** Where a tab in the main strip can go: the panel, to its trailing side. */
function mainTransferTargets(): readonly TabTransferTarget[] {
    return [{ zone: TRANSFER_ZONE_PANEL, label: t().app.tabs.sidePanel, side: "trailing" }];
}

/** A tab as a task's strip shows it: by its name, with no kind icon. */
function taskStripItem(tab: TabItem): TabItem {
    if (tab.icon === undefined) return tab;
    const { icon: _icon, ...named } = tab;
    return named;
}

/**
 * A task's shared side pane, drawn by the panel ahead of this viewer's own
 * views. Its tabs are named by strip id; see `taskTabStripId`.
 */
interface HappyAgentPanelShared {
    readonly tabs: readonly TabItem[];
    /**
     * Activity or the new tab in front; absent while a shared tab or a view
     * of this viewer's own is.
     */
    readonly own?: "activity" | "start";
    /** Whether the new tab is in the strip, and what opens and closes it. */
    readonly startOpen: boolean;
    readonly onStart: () => void;
    readonly onStartClose: () => void;
    /** The shared tab in front; absent while one of this viewer's views is. */
    readonly front?: string;
    /** The shared tabs' views, their front one under the header the pane's chrome gives it. */
    readonly views: (layout: PaneHeaderChrome["layout"]) => readonly RetainedView[];
    readonly onSelect: (stripId: string) => void;
    readonly onClose: (stripId: string) => void;
    /** The strip was reordered into `after` by dragging `movedId`. */
    readonly onReorder: (after: readonly string[], movedId: string) => void;
    /** A shared tab's menu, and the row chosen from it; see `taskTabMenuItems`. */
    readonly menuItems: (stripId: string) => MenuItem[];
    readonly onMenuSelect: (stripId: string, itemId: string) => void;
    /** Whether the shared tab in front is a chat, which runs to the pane's top edge. */
    readonly frontChat: boolean;
    /** Whether that chat is the task's own, which a lone pane draws nothing over. */
    readonly frontOwnChat: boolean;
    /** The rows of the lone tab's ⋯, offered by a right click on its band. */
    readonly bandMenu?: TabbedPaneProps["bandMenu"];
    /** What can be started, heading Activity; the new tab offers all but a page, which it is. */
    readonly addTools: readonly BrowserStartTool[];
    /** Opens the page a new tab was asked for as a shared tab, in the new tab's place. */
    readonly addPage: (url: string) => void;
    /** Where the task's agent browses from, which a new tab's bar names. */
    readonly browserContext?: BrowserContext;
}

/**
 * Whether a cloud task hides one of this viewer's own side views: its Files,
 * and a file a shared tab could show instead. What no shared tab can show —
 * a file read through a link out of the task's tree, a file named by a path
 * a tab cannot hold, the edits made to a file outside the task's folder —
 * is still shown here.
 */
function taskPanelViewHidden(
    id: string,
    panelFile: HappyAgentFileTabSnapshot | undefined,
): boolean {
    return (
        id === "files" ||
        (id === HAPPY_AGENT_PANEL_FILE_VIEW_ID &&
            panelFile !== undefined &&
            panelFile.linked === undefined &&
            happyAgentTaskLayoutFilePathValid(panelFile.path))
    );
}

/** The live tool tabs currently drawn on one side of the workspace. */
function toolTabsPlaced(
    panel: HappyAgentPanelSnapshot,
    placement: "panel" | "main",
): readonly HappyAgentPanelTabSnapshot[] {
    return panel.tabs.filter((tab) => tab.placement === placement);
}

/**
 * What Command-W closes: the right pane's tab while the keyboard is in the
 * pane, or the pane itself when nothing in it is closable; otherwise the main
 * content's tab, exactly as before the pane had tabs of its own.
 */
export function workspaceCloseTargetFind(
    focusedPane: TaskLayoutPaneName,
    panel: HappyAgentPanelSnapshot,
    checkoutClosed: boolean,
): { type: "view"; viewId: string } | { type: "pane" } | { type: "main" } {
    if (focusedPane !== "side" || !panel.open || checkoutClosed) return { type: "main" };
    const viewId =
        panelCloseTargetFind(panel) ??
        (panel.activeViewId === "files" && panel.filesViewOpen ? "files" : undefined);
    return viewId === undefined ? { type: "pane" } : { type: "view", viewId };
}

function panelCloseTargetFind(panel: HappyAgentPanelSnapshot): string | undefined {
    if (!panel.open || panel.activeViewId === "files" || panel.activeViewId === "artifacts")
        return undefined;
    if (panel.activeViewId === "activity") return "activity";
    if (panel.activeViewId === "usage") return "usage";
    if (panel.activeViewId === "devices") return "devices";
    if (panel.activeViewId === "preview") return panel.previewEntryId ? "preview" : undefined;
    if (panel.activeViewId === "change") return panel.changeViewPath ? "change" : undefined;
    if (panel.activeViewId === "file") return panel.fileViewOpen ? "file" : undefined;
    if (panel.activeViewId === "artifact") return panel.artifactView ? "artifact" : undefined;
    const tab = panel.tabs.find(
        (entry) => entry.id === panel.activeViewId && entry.placement === "panel",
    );
    return tab?.id;
}

/**
 * One tab per tool, iconed by what it holds. An artifact is named by its live
 * title, which the strip drawing it reads.
 */
function toolTabItems(
    tabs: readonly HappyAgentPanelTabSnapshot[],
    artifactLabel?: (artifactId: HappyAgentArtifactId) => string,
): TabItem[] {
    return tabs.map((tab) => ({
        closable: true,
        id: tab.id,
        label: tab.kind === "artifact" ? (artifactLabel?.(tab.artifactId) ?? tab.label) : tab.label,
        icon:
            tab.kind === "terminal"
                ? ("terminal" as const)
                : tab.kind === "artifact"
                  ? ("package" as const)
                  : tab.kind === "chat"
                    ? ("agents" as const)
                    : ("globe" as const),
    }));
}

/**
 * What a tab holding an artifact is called: the same live title a reference
 * to it reads as, and "Artifact" until that title has been read.
 */
function artifactTabLabelOf(
    titles: HappyAgentArtifactTitlesSnapshot,
    titlesStore: HappyAgentArtifactTitlesStore,
    artifactId: HappyAgentArtifactId,
): string {
    const view = messageReferencesCreate({
        titles,
        titlesStore,
        entities: messageReferenceEntities(undefined),
        onArtifactOpen: () => undefined,
    }).view({ kind: "artifact", id: artifactId });
    return view.type === "link" && view !== ARTIFACT_READING
        ? view.label
        : t().app.attachments.artifact;
}

/**
 * The version a viewer has on screen for one artifact, to carry it across the
 * window: what the reader picked in it, or absent while it follows the latest.
 * A viewer not yet holding that artifact has shown no other version, so the
 * one the tab was opened on stands.
 */
function artifactVersionOnScreen(
    store: HappyAgentArtifactViewerStore,
    artifactId: HappyAgentArtifactId,
    opened: number | undefined,
): number | undefined {
    const viewer = store.get();
    return viewer.artifactId === artifactId ? viewer.versionSelected : opened;
}

/**
 * The sidebar row an address lands on. A subtask is its own row, addressed by
 * its conversation. A worktree a subtask works in is not listed under its
 * project at all, so any other address inside it — the workspace alone, a file,
 * another conversation there — lands on that subtask's row too. A bot's own
 * folder is the bot's row, whichever of its folder-sharing tasks it holds.
 */
function activeRowId(
    bots: readonly HappyAgentBot[],
    rootTasks: readonly HappyAgentTask[],
    groupId: string,
    chatId: string | undefined,
): string {
    const tasks = happyAgentBotSubtasks([...bots, ...rootTasks]);
    const addressed = tasks.find((task) => task.conversation.id === chatId);
    if (addressed) return addressed.conversation.id;
    if (bots.some((bot) => bot.workspaceId === groupId)) return groupId;
    if (rootTasks.some((task) => task.workspaceId === groupId)) return groupId;
    return tasks.find((task) => task.workspaceId === groupId)?.conversation.id ?? groupId;
}

/** The project a sidebar row belongs to, and whether the row is one of its worktrees. */
function rowOwnerFind(
    projects: readonly HappyAgentProjectGroup[],
    id: string,
):
    | { readonly project: HappyAgentProjectGroup; readonly worktreeId?: HappyAgentWorktreeId }
    | undefined {
    for (const project of projects) {
        if (project.id === id) return { project };
        for (const worktree of project.worktrees)
            if (worktree.id === id) return { project, worktreeId: worktree.id };
    }
    return undefined;
}

/**
 * Whether the row's checkout refuses a new session. Its write refusal covers
 * what `sessionCreateAvailable` withholds "+" for: a checkout being prepared,
 * as well as one that failed, is being removed, or lost its folder.
 */
function rowSessionCreateRefused(owner: NonNullable<ReturnType<typeof rowOwnerFind>>): boolean {
    const group =
        owner.worktreeId === undefined
            ? owner.project
            : owner.project.worktrees.find((worktree) => worktree.id === owner.worktreeId);
    return group?.writeRefusal !== undefined;
}

/** A group with no conversation has no transcript; the constant keeps the prop stable. */
const NO_ENTRIES: readonly ConversationEntry[] = [];

/** A window with no machine yet holds no projects; the constant keeps the prop stable. */
const NO_PROJECTS: readonly HappyAgentProjectGroup[] = [];

/** A machine that lists no joined tasks; the constant keeps the prop stable. */
const NO_TASKS: readonly HappyAgentTask[] = [];

/** Resolves the selected preview against the current immutable conversation snapshot. */
function previewToolFind(
    conversation: HappyAgentWorkspaceSnapshot["conversation"],
    entryId: string | undefined,
): ConversationToolCall | undefined {
    if (entryId === undefined || conversation.type !== "ready") return undefined;
    const entry = conversation.value.entries.find(
        (candidate) => candidate.kind === "agentActivity" && candidate.id === entryId,
    );
    return entry?.kind === "agentActivity" && entry.activity.kind === "tool"
        ? entry.activity.tool
        : undefined;
}

/** The presented file the Preview tab names, when it names one that is still there. */
function previewMediaFind(
    conversation: HappyAgentWorkspaceSnapshot["conversation"],
    tool: ConversationToolCall | undefined,
    index: number | undefined,
): HappyAgentPreviewMedia | undefined {
    if (conversation.type !== "ready" || tool === undefined || index === undefined)
        return undefined;
    const item = tool.presentation?.type === "media" ? tool.presentation.items[index] : undefined;
    return item === undefined
        ? undefined
        : {
              agentId: conversation.value.conversationId,
              toolCallId: tool.toolCallId,
              index,
              item,
          };
}

/** One tab per session in the open group, marked while the agent is working. */
function sessionTabs(
    group: OpenGroup,
    titleShimmerEnabled: boolean,
    hideAvatar = false,
    /** The conversation of a draft task here: a New Tab, whose title is a placeholder. */
    draftConversationId?: string,
): TabItem[] {
    return group.conversations.map((summary) => ({
        id: summary.id,
        ...(summary.id === draftConversationId
            ? { label: t().app.newTabFlow.title, labelPlaceholder: true }
            : { label: summary.title }),
        labelShimmer: titleShimmerEnabled,
        ...(hideAvatar ? {} : { icon: "chat" as const }),
        // Stated even when false; the activity marks sit at the trailing edge,
        // so work starting or finishing never slides the title sideways.
        busy: summary.activity === "running",
        waiting: summary.activity === "waiting",
        awaitingInput: summary.activity === "awaitingInput",
        unread: summary.unread === true,
    }));
}

/**
 * Keeps a bot's one conversation first in the strip and refuses to close it.
 *
 * A bot *is* that conversation: it was created with the bot, it is the only one
 * there will ever be, and there is no control anywhere that could bring it back.
 * So it does not take its chances in the reader's tab order the way an ordinary
 * session does — it holds the leading position whatever else is opened beside
 * it, and the files and tools a reader opens from it arrange themselves after.
 *
 * Every other group passes through untouched: `sessionId` is absent unless the
 * open group is a bot's.
 */
function botTabPin(items: readonly TabItem[], sessionId: string | undefined): TabItem[] {
    if (sessionId === undefined) return items as TabItem[];
    const pinned = items.find((item) => item.id === sessionId);
    if (pinned === undefined) return items as TabItem[];
    return [{ ...pinned, closable: false }, ...items.filter((item) => item.id !== sessionId)];
}

/** The group's tabs in the order the workspace records; shared with voice's AppState. */
const tabsOrdered = happyAgentTabsOrdered;

/** The tab action ids the strip's context menu dispatches back to this surface. */
const TAB_MENU_CLOSE = "close";
/** The rows of a task's shared tab's menu; see `taskTabMenuItems`. */
const TASK_TAB_MENU_VIEW = "task-tab-view:";
function taskTabMenuCloseItem() {
    return {
        kind: "item",
        id: "task-tab-close",
        label: t().app.tabs.close,
    } as const satisfies MenuItem;
}
function taskTabMenuRevealFilesItem() {
    return {
        kind: "item",
        id: "task-tab-reveal-files",
        label: t().app.tabs.revealInFiles,
        icon: "files",
    } as const satisfies MenuItem;
}
function taskTabViewLabel(kind: HappyAgentFileTabKind): string {
    const words = t().app.tabs;
    const labels: Readonly<Record<HappyAgentFileTabKind, string>> = {
        file: words.showFile,
        diff: words.showChanges,
        document: words.showPage,
        media: words.showFile,
    };
    return labels[kind];
}
function fileTabRevealItem() {
    return {
        kind: "item",
        id: "reveal",
        label: t().app.tabs.showInFinder,
        icon: "folder-open",
    } as const satisfies MenuItem;
}
function agentTabSidebarRevealItem() {
    return {
        kind: "item",
        id: "sidebar-reveal",
        label: t().app.tabs.revealInSidebar,
        icon: "locate",
    } as const satisfies MenuItem;
}
const TAB_MENU_CLOSE_OTHERS = "close-others";
const TAB_MENU_CLOSE_LEFT = "close-left";
const TAB_MENU_CLOSE_RIGHT = "close-right";
const TAB_MENU_CLOSE_ALL = "close-all";
const fileDocumentIdentities = new WeakMap<object, number>();
let fileDocumentIdentityNext = 0;

/** What the window reads from the voice call; the call bar reads the rest itself. */
interface GptLiveWindowView {
    /** What the call is pointing at. */
    readonly voiceFocus: GptLiveVoiceFocus | undefined;
    /** Whether the status bar holds a call, which then leads it. */
    readonly callHeld: boolean;
}
const gptLiveWindowViews = new WeakMap<GptLiveStore, GptLiveWindowView>();

/**
 * The window's one selection from the voice call's store. It keeps its
 * identity until what the call points at or whether a call is held changes,
 * so the call's transcript, which moves many times a second, never
 * re-renders the window.
 */
function gptLiveWindowView(store: GptLiveStore): GptLiveWindowView {
    const snapshot = store.get();
    const callHeld = snapshot.call.kind !== "idle";
    const previous = gptLiveWindowViews.get(store);
    if (
        previous !== undefined &&
        previous.voiceFocus === snapshot.voiceFocus &&
        previous.callHeld === callHeld
    )
        return previous;
    const view = { voiceFocus: snapshot.voiceFocus, callHeld };
    gptLiveWindowViews.set(store, view);
    return view;
}

/**
 * The context menu a file or tool tab offers: the usual sweeps — this tab, the
 * others, everything to one side, the whole strip. A sweep still applies each
 * tab's own close semantics, so a session it reaches is archived. A sweep with
 * nothing to act on stays visible but disabled, so the menu keeps one shape
 * wherever it opens. A session's own tab offers no sweeps.
 */
function tabStripMenu(left: number, right: number): MenuItem[] {
    return [
        { kind: "item", id: TAB_MENU_CLOSE, label: t().app.tabs.close },
        { kind: "separator" },
        {
            kind: "item",
            id: TAB_MENU_CLOSE_OTHERS,
            label: t().app.tabs.closeOthers,
            disabled: left + right === 0,
        },
        {
            kind: "item",
            id: TAB_MENU_CLOSE_LEFT,
            label: t().app.tabs.closeLeft,
            disabled: left === 0,
        },
        {
            kind: "item",
            id: TAB_MENU_CLOSE_RIGHT,
            label: t().app.tabs.closeRight,
            disabled: right === 0,
        },
        { kind: "separator" },
        { kind: "item", id: TAB_MENU_CLOSE_ALL, label: t().app.tabs.closeAll },
    ];
}

function fileTabDirty(tab: HappyAgentFileTabSnapshot): boolean {
    if (tab.draft === undefined || tab.document.type !== "ready") return false;
    const document = tab.document.value;
    const saved =
        "newContent" in document
            ? document.newContent
            : "content" in document
              ? document.content
              : undefined;
    return saved !== undefined && tab.draft !== saved;
}

/** The same familiar file-type glyph whether a file is open or in tab history. */
function fileTabIcon(
    path: string,
    kind: HappyAgentFileTabKind,
): "doc" | "globe" | "image" | "play" {
    const preview = kind === "media" ? filePreviewKind(path) : undefined;
    return kind === "document"
        ? "globe"
        : preview === "image"
          ? "image"
          : preview === "video" || preview === "audio"
            ? "play"
            : "doc";
}

/**
 * Exact identity of the ready document a file tab is currently drawing.
 *
 * A Git revision can advance before its replacement read settles while the old
 * ready document deliberately stays visible. Keying the editor from the loaded
 * object keeps that old parsed state attached to the old content until the new
 * document actually arrives. Weak keys add no lifetime beyond the tab/cache.
 */
function fileDocumentKey(tabId: string, document: object): string {
    let identity = fileDocumentIdentities.get(document);
    if (identity === undefined) {
        fileDocumentIdentityNext += 1;
        identity = fileDocumentIdentityNext;
        fileDocumentIdentities.set(document, identity);
    }
    return `${tabId}\u0000${String(identity)}`;
}

function fileTabItem(tab: HappyAgentFileTabSnapshot): TabItem {
    // A tab of a picture says picture. Wearing the document glyph over every
    // open file made the strip a row of identical marks with only the name to
    // tell them apart.
    return {
        id: tab.id,
        label: tab.path.split("/").at(-1) ?? tab.path,
        dirty: fileTabDirty(tab),
        icon: fileTabIcon(tab.path, tab.kind),
        preview: tab.preview,
    };
}

/**
 * How opening one file should show it.
 *
 * A picture, a video, or an archive has no text view worth offering, and asking
 * for one only produced "Binary files cannot be opened in the editor." over the
 * thing the reader just clicked. Ordinary source asks for a file; the workspace
 * state upgrades that intent to a diff only when its live Git snapshot says the
 * path is changed.
 */
export function fileTabKind(path: string): HappyAgentFileTabKind {
    const kind = filePreviewKind(path);
    if (
        kind === "image" ||
        kind === "video" ||
        kind === "audio" ||
        kind === "pdf" ||
        kind === "model"
    )
        return "media";
    if (kind === "binary") return "media";
    // An HTML file is text that is also a page. It opens as the page, with its
    // source a toggle away, even out of the changed list: someone opening a
    // document wants to see the document.
    if (kind === "html") return "document";
    return "file";
}

function fileHighlightLanguageKey(path: string): string {
    const name = path.slice(path.lastIndexOf("/") + 1).toLowerCase();
    // Pierre resolves language from the complete basename. Keeping the
    // complete name avoids treating `component.d.ts` and `component.ts` as
    // interchangeable cache entries just because their final extension agrees.
    return name;
}

/** Compact identity shared by saved source previews with the same bytes/language. */
function fileHighlightCacheKey(path: string, hash: string): string {
    return `h:${hash}:${fileHighlightLanguageKey(path)}`;
}

function markdownHighlightCacheKey(path: string, hash: string): string {
    return `m:${hash}:${fileHighlightLanguageKey(path)}`;
}

/**
 * One path as the checkout addresses it. A transcript names files the way the
 * agent saw them, which is usually an absolute path on the machine running the
 * session; the host reads paths inside the checkout, so its root is stripped
 * when the path is under it and the path is otherwise passed through unchanged.
 * A leading `./` is the same file written the way a shell prompt writes it, and
 * the host addresses that file without it.
 */
export function workspacePathRelative(path: string, root: string | undefined): string {
    const windows =
        /^[a-z]:[\\/]/iu.test(path) ||
        path.startsWith("\\\\") ||
        (root !== undefined && (/^[a-z]:[\\/]/iu.test(root) || root.startsWith("\\\\")));
    const normalized = (windows ? path.replaceAll("\\", "/") : path).replace(/^(?:\.\/)+/u, "");
    if (root === undefined) return normalized;
    const base = (windows ? root.replaceAll("\\", "/") : root).replace(/\/+$/u, "");
    const contained = /^[a-z]:\//iu.test(base)
        ? normalized.toLowerCase().startsWith(`${base.toLowerCase()}/`)
        : normalized.startsWith(`${base}/`);
    return base.length > 0 && contained ? normalized.slice(base.length + 1) : normalized;
}

/**
 * A link inside a rendered document, resolved against the document holding it.
 * `../DESIGN.md` in `docs/guide.md` is `DESIGN.md`, which is the file the reader
 * asked for; an absolute path names itself.
 */
function documentLinkResolve(from: string, href: string): string {
    if (href.startsWith("/") || /^[a-z]:\//iu.test(href)) return href;
    const segments = from.split("/").slice(0, -1);
    for (const segment of href.split("/")) {
        if (segment === "" || segment === ".") continue;
        if (segment === "..") segments.pop();
        else segments.push(segment);
    }
    return segments.join("/");
}

/**
 * The tasks a window can open: the reader's own, then every active one they
 * have not joined. One they left is still found in search, and opening it from
 * there joins it again; it shows here while that join is on its way.
 */
function tasksOpenable(list: {
    readonly tasks: readonly HappyAgentTask[];
    readonly taskDirectory: readonly HappyAgentTask[];
}): readonly HappyAgentTask[] {
    const joined = new Set<string>(list.tasks.map((task) => task.id));
    const unjoined = list.taskDirectory.filter((task) => !joined.has(task.id));
    return unjoined.length === 0 ? list.tasks : [...list.tasks, ...unjoined];
}

/**
 * Resolves an addressed group id against the list, matching projects, worktrees
 * and bots alike.
 *
 * A bot resolves to its own dedicated workspace holding its one conversation.
 * It is a group in every way this surface cares about — it is addressed, it has
 * a directory, it renders a chat — and it is only the sidebar that keeps bots
 * apart from projects, so the whole screen below reads one shape rather than
 * asking at every turn which kind of thing is open.
 */
function openGroupFind(
    projects: readonly HappyAgentProjectGroup[],
    bots: readonly HappyAgentBot[],
    rootTasks: readonly HappyAgentTask[],
    archivedTasks: readonly HappyAgentTask[],
    groupId: string | undefined,
    conversationId?: string,
    agentsRead?: HappyAgentAgentTitlesSnapshot,
): OpenGroup | undefined {
    if (groupId === undefined) return undefined;
    const tasks = happyAgentBotSubtasks([...bots, ...rootTasks]).filter(
        (task) => task.workspaceId === groupId,
    );
    const bot = bots.find((candidate) => candidate.workspaceId === groupId);
    const rootTask = rootTasks.find((candidate) => candidate.workspaceId === groupId);
    const task =
        tasks.find((entry) => entry.conversation.id === conversationId) ??
        (conversationId === undefined && bot === undefined && rootTask === undefined
            ? tasks[0]
            : undefined);
    if (task) {
        const worktree = projects
            .flatMap((project) => project.worktrees)
            .find((entry) => entry.id === groupId);
        return {
            id: task.workspaceId,
            singleConversationId: task.conversation.id,
            name: task.conversation.title,
            home: false,
            conversations: [task.conversation],
            changes: worktree?.changes ?? [],
            ...(worktree?.changesStatus === undefined
                ? {}
                : { changesStatus: worktree.changesStatus }),
            ...(worktree === undefined ? {} : { lifecycle: worktree.lifecycle }),
            create: { cwd: task.path, worktreeId: task.workspaceId },
            path: task.path,
        };
    }
    // A task opens the way a bot does: its one conversation, pinned, with its
    // folder's files, terminals, and git in the panel beside it.
    if (rootTask)
        return {
            id: rootTask.workspaceId,
            singleConversationId: rootTask.conversation.id,
            name: rootTask.name,
            home: false,
            conversations: [rootTask.conversation],
            changes: [],
            create: { cwd: rootTask.path, worktreeId: rootTask.workspaceId },
            path: rootTask.displayPath,
        };
    if (bot)
        return {
            id: bot.workspaceId,
            singleConversationId: bot.conversation.id,
            name: bot.name,
            home: false,
            conversations: [bot.conversation],
            changes: [],
            // The bot's folder, so files and attachments land in it. Starting a
            // second conversation here is refused separately: a bot has exactly
            // one, and `sessionCreateAvailable` is what withholds that control.
            create: { cwd: bot.path, worktreeId: bot.workspaceId },
            path: bot.displayPath,
        };
    for (const project of projects) {
        if (project.id === groupId)
            return {
                id: project.id,
                name: project.name,
                home: project.kind === "home",
                conversations: project.conversations,
                changes: project.changes ?? [],
                ...(project.changesStatus === undefined
                    ? {}
                    : { changesStatus: project.changesStatus }),
                create: { cwd: project.path },
                lifecycle: project.lifecycle,
                path: project.displayPath,
            };
        for (const worktree of project.worktrees)
            if (worktree.id === groupId)
                return {
                    id: worktree.id,
                    name: worktree.name,
                    home: false,
                    conversations: worktree.conversations,
                    changes: worktree.changes ?? [],
                    ...(worktree.changesStatus === undefined
                        ? {}
                        : { changesStatus: worktree.changesStatus }),
                    create: { cwd: worktree.path, worktreeId: worktree.id },
                    lifecycle: worktree.lifecycle,
                    path: worktree.displayPath,
                };
    }
    // Archived while open: the conversation stays on screen, its input locked
    // with the reason, rather than the window falling back to an empty pane.
    const archived = archivedTasks.find((candidate) => candidate.workspaceId === groupId);
    if (archived)
        return {
            id: archived.workspaceId,
            singleConversationId: archived.conversation.id,
            name: archived.name,
            home: false,
            conversations: [archived.conversation],
            changes: [],
            path: archived.displayPath,
        };
    // An agent no listing holds, such as an archived subtask a message linked
    // to, read by id: its one conversation opens to read.
    const read = agentsRead && happyAgentAgentTitleOfWorkspace(agentsRead, groupId);
    if (read && (conversationId === undefined || conversationId === read.id))
        return {
            id: groupId as HappyAgentGroupId,
            singleConversationId: read.id,
            name: read.title || t().app.references.untitledAgent,
            home: false,
            conversations: [
                {
                    id: read.id,
                    title: read.title,
                    activity: "idle",
                    updatedAt: read.updatedAt,
                    participants: [],
                },
            ],
            changes: [],
            path: "",
        };
    return undefined;
}

/**
 * The composer prompt names where the message lands. A window holds several
 * projects and worktrees at once, and their names read as anything from `happy`
 * to `Fix login redirect`, so the group is quoted rather than glued into a
 * sentence that only reads well for one kind of title.
 */
/**
 * Why a composer with no model to send to takes nothing, said when the reader
 * clicks it. The prompt above it keeps naming who the message is for.
 */
function modelsNotConfiguredNote(): string {
    return t().app.composer.modelsNotConfigured;
}

function composerPlaceholder(groupName: string | undefined): string {
    return groupName === undefined
        ? t().app.composer.placeholder
        : t().app.composer.placeholderIn({ group: groupName });
}

/**
 * The line above the input of a chat the reader may only read. It names the agent
 * holding the conversation, because that is the fact the reader needs: this work
 * belongs to something already running and is not waiting on a message. A chat
 * whose title has not been written yet says the same thing without a name rather
 * than falling back to jargon about what kind of chat it is.
 */
function conversationLockedNotice(title: string | undefined): string {
    return title === undefined || title === ""
        ? t().app.composer.running
        : t().app.composer.runningNamed({ title });
}

/** A sidebar row's id: which Happy Agent it belongs to, then the group inside it. */
function happyAgentItemId(happyAgentId: string, id: string): string {
    return `${happyAgentId}/${id}`;
}

/**
 * One Happy Agent contributes two headed lists, and a section id says which of
 * them a heading control or a drag came from.
 *
 * They are separate sections rather than one list with the bots at the top,
 * because a section is exactly what the sidebar arranges rows within: rows in
 * one section are peers a drag rearranges among each other, and a bot and a
 * project are not peers — a bot dropped past the last one has no meaning
 * against a project, and the drop had to be bent into "first among the bots" to
 * mean anything at all. Given a section of their own, bots are dragged among
 * bots and projects among projects, and neither list has to know about the
 * other.
 */
const HAPPY_AGENT_SECTION_PREFIX = "happy-agent:";
const HAPPY_AGENT_BOTS_SECTION_PREFIX = "happy-agent-bots:";
const HAPPY_AGENT_TASKS_SECTION_PREFIX = "happy-agent-tasks:";
const HAPPY_AGENT_SURFACES_SECTION_PREFIX = "happy-agent-surfaces:";

function happyAgentSectionId(happyAgentId: string): string {
    return `${HAPPY_AGENT_SECTION_PREFIX}${happyAgentId}`;
}

function happyAgentBotsSectionId(happyAgentId: string): string {
    return `${HAPPY_AGENT_BOTS_SECTION_PREFIX}${happyAgentId}`;
}

function happyAgentTasksSectionId(happyAgentId: string): string {
    return `${HAPPY_AGENT_TASKS_SECTION_PREFIX}${happyAgentId}`;
}

function happyAgentSurfacesSectionId(happyAgentId: string): string {
    return `${HAPPY_AGENT_SURFACES_SECTION_PREFIX}${happyAgentId}`;
}

/** Which of a Happy Agent's lists a section id names, and whose it is. */
function happyAgentSectionParse(sectionId: string):
    | {
          readonly happyAgentId: string;
          readonly kind: "bots" | "tasks" | "surfaces" | "projects";
      }
    | undefined {
    if (sectionId.startsWith(HAPPY_AGENT_SURFACES_SECTION_PREFIX))
        return {
            happyAgentId: sectionId.slice(HAPPY_AGENT_SURFACES_SECTION_PREFIX.length),
            kind: "surfaces",
        };
    if (sectionId.startsWith(HAPPY_AGENT_TASKS_SECTION_PREFIX))
        return {
            happyAgentId: sectionId.slice(HAPPY_AGENT_TASKS_SECTION_PREFIX.length),
            kind: "tasks",
        };
    if (sectionId.startsWith(HAPPY_AGENT_BOTS_SECTION_PREFIX))
        return {
            happyAgentId: sectionId.slice(HAPPY_AGENT_BOTS_SECTION_PREFIX.length),
            kind: "bots",
        };
    if (sectionId.startsWith(HAPPY_AGENT_SECTION_PREFIX))
        return {
            happyAgentId: sectionId.slice(HAPPY_AGENT_SECTION_PREFIX.length),
            kind: "projects",
        };
    return undefined;
}

function happyAgentItemParse(value: string): {
    readonly happyAgentId: string;
    readonly id: string;
} {
    const boundary = value.indexOf("/");
    return boundary < 0
        ? { id: "", happyAgentId: value }
        : { id: value.slice(boundary + 1), happyAgentId: value.slice(0, boundary) };
}

/**
 * The window's Happy Agents, each with its own projects, as one sidebar. Every row is
 * addressed by its Happy Agent and then by the group inside it, so a project on another
 * machine is selected, renamed, archived, and reordered through exactly the same
 * controls as one on this machine — against that machine's own workspace store.
 *
 * A machine that is not connected keeps the projects and work last confirmed
 * from it. Those rows remain navigation targets while their Happy Agent-backed actions
 * are disabled; reachability changes the section's state, not its membership.
 */
/**
 * The pinned rows in the order this window keeps them. A row the reader has
 * never moved — a newly reachable machine, for example — stays where the window
 * offered it, so an arrangement is a decision about the rows it was made about
 * and nothing else.
 */
function pinnedArrange(rows: readonly SidebarItem[], order: readonly string[]): SidebarItem[] {
    const byId = new Map(rows.map((row) => [row.id, row]));
    return happyAgentNavigationOrderApply(
        rows.map((row) => row.id),
        order,
    ).flatMap((id) => {
        const row = byId.get(id);
        return row ? [row] : [];
    });
}

function happyAgentSidebarItemAvailability(
    item: SidebarItem,
    happyAgent: AppHappyAgentEntry,
): Pick<SidebarItem, "action" | "secondaryAction"> {
    const disconnected = happyAgent.status !== "connected";
    return {
        ...(item.action && disconnected
            ? { action: { ...item.action, disabled: true } }
            : item.action
              ? { action: item.action }
              : {}),
        ...(item.secondaryAction && disconnected
            ? { secondaryAction: { ...item.secondaryAction, disabled: true } }
            : item.secondaryAction
              ? { secondaryAction: item.secondaryAction }
              : {}),
    };
}

/**
 * The sections with the reader's folding applied, marked on the rows that carry
 * something nested under them.
 *
 * Said once over the finished sections rather than inside each builder above:
 * every one of them states rows with a depth, the row ids are only their final
 * ones by the time they reach here, and folding is one fact about the sidebar
 * rather than something a project, a folder and a contact list should each have
 * to remember. A row nothing is nested under is left alone, so it never claims a
 * fold that would do nothing.
 */
function sectionsCollapsed(
    sections: readonly SidebarSection[],
    collapsed: ReadonlySet<string>,
): SidebarSection[] {
    if (collapsed.size === 0) return sections as SidebarSection[];
    return sections.map((section) => ({
        ...section,
        items: section.items.map((item, index) =>
            collapsed.has(item.id) && (section.items[index + 1]?.depth ?? 0) > (item.depth ?? 0)
                ? { ...item, collapsed: true }
                : item,
        ),
    }));
}

/**
 * The Bots heading's way back to the bots the reader hid: a control beside the
 * +, there only while something is hidden, opening a menu that names each one.
 * Hiding is this window's own record, so the control works offline too.
 */
function hiddenBotsAction(
    happyAgent: AppHappyAgentEntry,
    attention: HappyAgentAttentionSnapshot,
): Pick<SidebarSection, "secondaryAction"> {
    const hidden = happyAgentSidebarTree(happyAgent).bots.filter(
        (bot) => happyAgentBotAttention(attention, happyAgent.id, bot.id) === "hidden",
    );
    if (hidden.length === 0) return {};
    return {
        secondaryAction: {
            icon: "eye-off",
            label: t().app.view.hiddenBots,
            reveal: "hover",
            menuItems: [
                { kind: "label", label: t().app.view.hiddenBots },
                ...hidden.map(
                    (bot): MenuItem => ({
                        kind: "item",
                        id: `${BOTS_MENU_SHOW_PREFIX}${bot.id}`,
                        label: t().app.messaging.show({ name: bot.name }),
                        icon: "eye",
                    }),
                ),
                ...(hidden.length > 1
                    ? ([
                          { kind: "separator" },
                          { kind: "item", id: BOTS_MENU_SHOW_ALL, label: t().app.view.showAll },
                      ] as const)
                    : []),
            ],
        },
    };
}

/**
 * The sidebar rows a voice target can be: a subtask's own row, which is named
 * by its conversation, then the row of the group it lives in — a bot's or
 * task's workspace, a project, or a worktree. A session has no row of its own,
 * so it is pointed at through its group.
 */
function voiceFocusRowIds(focus: GptLiveVoiceFocus): string[] {
    const { target } = focus;
    return [
        ...("sessionId" in target ? [happyAgentItemId(target.connectionId, target.sessionId)] : []),
        happyAgentItemId(target.connectionId, target.groupId),
    ];
}

/** The folded rows over `items[at]`, innermost first. */
function itemFoldsOver(
    items: readonly SidebarItem[],
    at: number,
    collapsed: ReadonlySet<string>,
): string[] {
    // Walking up: each earlier row shallower than the last one found is the next ancestor out.
    const folded: string[] = [];
    let depth = items[at]!.depth ?? 0;
    for (let index = at - 1; index >= 0 && depth > 0; index--) {
        const ancestor = items[index]!;
        if ((ancestor.depth ?? 0) >= depth) continue;
        depth = ancestor.depth ?? 0;
        if (collapsed.has(ancestor.id)) folded.push(ancestor.id);
    }
    return folded;
}

/** The folded rows over the row `rowId`, wherever in the sections it stands. */
function rowFoldsOver(
    sections: readonly SidebarSection[],
    collapsed: ReadonlySet<string>,
    rowId: string,
): string[] {
    for (const section of sections) {
        const index = section.items.findIndex((item) => item.id === rowId);
        if (index >= 0) return itemFoldsOver(section.items, index, collapsed);
    }
    return [];
}

/**
 * The sections with the reader's folding applied and the row a voice call
 * points at marked, separately from the row the window has selected.
 *
 * A navigation about to happen unfolds whatever is folded over its row for as
 * long as voice points there; the reader's folding is never written, so it is
 * back the moment the call points elsewhere. A mere mention leaves the folding
 * alone and marks the outermost folded row instead, or the Projects heading
 * when the whole list is folded away.
 */
function sectionsVoiceFocused(
    sections: readonly SidebarSection[],
    collapsed: ReadonlySet<string>,
    focus: GptLiveVoiceFocus | undefined,
    directory: AppHappyAgentDirectorySnapshot,
): SidebarSection[] {
    if (!focus) return sectionsCollapsed(sections, collapsed);
    let place: { readonly section: number; readonly index: number } | undefined;
    for (const id of voiceFocusRowIds(focus)) {
        for (let section = 0; section < sections.length && !place; section++) {
            const index = sections[section]!.items.findIndex((item) => item.id === id);
            if (index >= 0) place = { section, index };
        }
        if (place) break;
    }
    if (!place) {
        const { target } = focus;
        const bots =
            directory.happyAgents.find((entry) => entry.id === target.connectionId)?.bots ?? [];
        // Hidden bots stay selectable by voice. Their heading carries the cue
        // when the bot or a child has no visible row; the hidden choice stays put.
        const inBots = [...bots, ...happyAgentBotSubtasks(bots)].some(
            (entry) =>
                entry.workspaceId === target.groupId ||
                ("sessionId" in target && entry.conversation.id === target.sessionId),
        );
        const heading = inBots
            ? happyAgentBotsSectionId(target.connectionId)
            : happyAgentSectionId(target.connectionId);
        return sectionsCollapsed(
            sections.map((section) =>
                section.id === heading && (inBots || section.items.length === 0)
                    ? { ...section, voiceFocus: true }
                    : section,
            ),
            collapsed,
        );
    }
    const items = sections[place.section]!.items;
    const folded = itemFoldsOver(items, place.index, collapsed);
    const reveal = focus.reason === "navigation";
    const marked = reveal || folded.length === 0 ? items[place.index]!.id : folded.at(-1)!;
    const shown =
        reveal && folded.length > 0
            ? new Set([...collapsed].filter((id) => !folded.includes(id)))
            : collapsed;
    const section = place.section;
    return sectionsCollapsed(sections, shown).map((entry, index) =>
        index !== section
            ? entry
            : {
                  ...entry,
                  items: entry.items.map((item) =>
                      item.id === marked ? { ...item, voiceFocus: true } : item,
                  ),
              },
    );
}

/** Whether a voice target lives in one of a Happy Agent's projects, so its Projects list must show. */
function voiceFocusInProjects(
    focus: GptLiveVoiceFocus | undefined,
    directory: AppHappyAgentDirectorySnapshot,
): boolean {
    if (!focus) return false;
    const { target } = focus;
    return (
        directory.happyAgents
            .find((entry) => entry.id === target.connectionId)
            ?.projects.some(
                (project) =>
                    project.id === target.groupId ||
                    project.worktrees.some((worktree) => worktree.id === target.groupId),
            ) === true
    );
}

/** Happy Cloud lists the reader's own Chief of Staff first, and keeps it there. */
function cloudBotLeads(bot: HappyAgentBot): boolean {
    return bot.systemKey === "chief_of_staff";
}

function sidebarBots(happyAgent: AppHappyAgentEntry): readonly HappyAgentBot[] {
    const bots = happyAgentSidebarTree(happyAgent).bots;
    if (!happyAgent.happyCloud) return bots;
    // Sort a copy so the catalog and the relative order of other bots stay intact.
    return [...bots].sort((a, b) => Number(cloudBotLeads(b)) - Number(cloudBotLeads(a)));
}

function happyAgentSections(
    directory: AppHappyAgentDirectorySnapshot,
    titleShimmerEnabled: boolean,
    projectsVisibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    subtaskRows: (happyAgentId: string) => SubtaskRows,
    folded?: ReadonlySet<string>,
    spaces?: {
        readonly connectionId: string;
        readonly navigation: import("happy-desktop-state").SpaceNavigation;
    },
): SidebarSection[] {
    return directory.happyAgents.flatMap((happyAgent) => {
        const bots = sidebarBots(happyAgent);
        const subtasks = subtaskRows(happyAgent.id);
        return [
            // Keep the heading even with no bots: its action is where the first
            // one is named, and a machine with none is exactly where that is wanted.
            // Where no bot can be made here, an empty heading has nothing to offer.
            ...(happyAgentBotCreateOffered(happyAgent) ||
            bots.length > 0 ||
            (happyAgent.botsCreating ?? []).length > 0
                ? [
                      happyAgentBotsSection(
                          happyAgent,
                          bots,
                          titleShimmerEnabled,
                          projectsVisibility,
                          attention,
                          subtasks,
                      ),
                  ]
                : []),
            // The whole Bots block, including subtasks, precedes the open Spaces for this server.
            ...(spaces?.connectionId === happyAgent.id
                ? openedSpaceSections(spaces.navigation)
                : []),
            // A Happy Agent from before tasks has no task list to show, so it
            // offers no heading that could only ever stand empty. An empty
            // Recent is left out too: its only row would repeat New task.
            ...(happyAgentTasksSupported(happyAgent)
                ? [happyAgentTasksSection(happyAgent, titleShimmerEnabled, subtasks)].filter(
                      (section) => section.items.length > 0,
                  )
                : []),
            // The reader's own choice in settings for this connection: the
            // section goes entirely, heading and all, rather than folding. A Happy
            // Agent that runs no workspaces has no projects to list or add.
            ...(projectsVisibilityConnection(projectsVisibility, happyAgent.id).projectsHidden ||
            happyAgent.workspacesUnavailable
                ? []
                : [happyAgentProjectsSection(happyAgent, titleShimmerEnabled, folded)]),
        ];
    });
}

/**
 * The bot list under its Bots heading, with interactive subtasks nested
 * beneath. Cloud gives Chief of Staff the first position.
 */
function happyAgentBotsSection(
    happyAgent: AppHappyAgentEntry,
    bots: readonly HappyAgentBot[],
    titleShimmerEnabled: boolean,
    projectsVisibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    subtasks: SubtaskRows,
): SidebarSection {
    return {
        id: happyAgentBotsSectionId(happyAgent.id),
        label: t().app.view.bots,
        items: [
            ...bots.flatMap((bot) => {
                // A hidden bot leaves the list with everything nested
                // under it; a muted one stays, with its whole tree quiet.
                const botAttention = happyAgentBotAttention(attention, happyAgent.id, bot.id);
                if (botAttention === "hidden") return [];
                const muted = botAttention === "muted";
                const fixed = happyAgent.happyCloud && cloudBotLeads(bot);
                return [
                    {
                        ...botSidebarItem(bot, titleShimmerEnabled, muted),
                        ...(fixed ? { reorderable: false } : {}),
                    },
                    ...botSubtaskSidebarItems(
                        bot.subtasks,
                        happyAgent.projects,
                        titleShimmerEnabled,
                        subtasks,
                        1,
                        happyAgent.taskRepositories,
                    ).map((item) => ({
                        ...item,
                        ...(muted ? { muted: true } : {}),
                    })),
                ];
            }),
            // The host lists a new bot last, so a bot still being made
            // stands where it will arrive.
            ...(happyAgent.botsCreating ?? []).map((bot) =>
                botCreatingSidebarItem(bot, titleShimmerEnabled),
            ),
        ].map((item) => ({
            ...item,
            id: happyAgentItemId(happyAgent.id, item.id),
        })),
        // Naming a bot belongs to the Happy Agent named by this section, the
        // same way adding a project does; on Cloud the + asks the Chief of
        // Staff instead.
        // Once the machine has been seen, an outage disables the control
        // rather than removing it, so the sidebar does not move.
        ...(happyAgent.session && (happyAgent.happyCloud || happyAgentBotCreateOffered(happyAgent))
            ? {
                  action: {
                      disabled: happyAgent.status !== "connected",
                      icon: "plus" as const,
                      label: t().app.view.newBot,
                      reveal: "always" as const,
                  },
              }
            : {}),
        // Cloud restores hidden bots through Search instead of a heading menu.
        ...(happyAgent.happyCloud ? {} : hiddenBotsAction(happyAgent, attention)),
        // With the Projects list left out, what the Happy Agent said when it
        // failed still needs a heading to stand under.
        ...(projectsVisibilityConnection(projectsVisibility, happyAgent.id).projectsHidden &&
        happyAgent.status === "error" &&
        happyAgent.message !== undefined
            ? { error: happyAgent.message }
            : {}),
    };
}

/** A joined task's row with its subtasks nested under it, as Recent and a pin group list it. */
function taskSidebarItems(
    happyAgent: AppHappyAgentEntry,
    task: HappyAgentTask,
    titleShimmerEnabled: boolean,
    subtasks: SubtaskRows,
): SidebarItem[] {
    return [
        taskSidebarItem(
            task,
            titleShimmerEnabled,
            taskRepositoryStack(happyAgent.taskRepositories, task),
            taskChangeStats(happyAgent.taskRepositories, task),
            task === happyAgent.taskVisiting,
        ),
        ...botSubtaskSidebarItems(
            task.subtasks,
            happyAgent.projects,
            titleShimmerEnabled,
            subtasks,
            1,
            happyAgent.taskRepositories,
            happyAgent.taskRepositories?.tasks.get(task.id),
        ),
    ];
}

const TYPING_NONE: import("happy-desktop-state").HappyTypingSnapshot = { typists: [] };
const typingNone = () => TYPING_NONE;
const SIDEBAR_SETTINGS_NONE: HappyAgentSidebarSettingsSnapshot = { status: "unsupported" };
const PINS_NONE: HappyMessagePinsSnapshot = { status: "loading", pins: [], pinned: new Set() };
const pinsNone = () => PINS_NONE;
const PINS_SUBSCRIBE_NONE = () => () => undefined;
const sidebarSettingsNone = () => SIDEBAR_SETTINGS_NONE;
const CONVERSATION_READS_NONE: HappyAgentConversationReadsSnapshot = {
    availability: "unknown",
    reads: new Map(),
};
const conversationReadsNone = () => CONVERSATION_READS_NONE;

/**
 * How many unread mentions of the reader a row's conversations hold: a task's
 * across its own conversation and every subtask of it, a bot's, a subtask's and
 * an automaton's in their one conversation.
 */
function rowMentions(
    happyAgent: AppHappyAgentEntry,
    automata: import("happy-desktop-state").HappyAgentAutomataSnapshot,
    reads: HappyAgentConversationReadsSnapshot,
    taskMentions: ReadonlyMap<string, number>,
    rowId: string,
): number {
    if (reads.availability !== "available") return 0;
    const automatonId = automatonRowParse(rowId);
    if (automatonId !== undefined) {
        const automaton = automata.automata.find((entry) => entry.id === automatonId);
        return automaton === undefined ? 0 : (reads.reads.get(automaton.agentId)?.mentions ?? 0);
    }
    const row = happyAgentItemParse(rowId);
    if (row.happyAgentId !== happyAgent.id) return 0;
    const task = happyAgent.tasks?.find((entry) => entry.workspaceId === row.id);
    if (task) return taskMentions.get(task.id) ?? 0;
    const bot = happyAgent.bots.find((entry) => entry.workspaceId === row.id);
    if (bot) return reads.reads.get(bot.conversation.id)?.mentions ?? 0;
    // A subtask's row is its own conversation's.
    return reads.reads.get(row.id)?.mentions ?? 0;
}

/** The conversation whose GenUI Forms a row reports: a bot's, a task's, an automaton's, or the row's own. */
function rowFormsAgentId(
    happyAgent: AppHappyAgentEntry,
    automata: import("happy-desktop-state").HappyAgentAutomataSnapshot,
    rowId: string,
): string {
    const automatonId = automatonRowParse(rowId);
    if (automatonId !== undefined)
        return automata.automata.find((entry) => entry.id === automatonId)?.agentId ?? rowId;
    const row = happyAgentItemParse(rowId);
    if (row.happyAgentId !== happyAgent.id) return rowId;
    const task = happyAgent.tasks?.find((entry) => entry.workspaceId === row.id);
    if (task) return task.conversation.id;
    const bot = happyAgent.bots.find((entry) => entry.workspaceId === row.id);
    if (bot) return bot.conversation.id;
    return row.id;
}

/** The rows of a section with what GenUI Forms wait in each one's chat, as the server summed it. */
function sidebarFormsAttention(
    sections: readonly SidebarSection[],
    summaryOf: (
        rowId: string,
    ) => import("happy-desktop-state").HappyAgentFormPendingSummary | undefined,
): SidebarSection[] {
    return sections.map((section) => {
        let changed = false;
        const items = section.items.map((item) => {
            if (item.kind === "section") return item;
            const summary = summaryOf(item.id);
            if (!summary) return item;
            changed = true;
            return {
                ...item,
                attention: { label: summary.topLabel, count: summary.count },
            };
        });
        return changed ? { ...section, items } : section;
    });
}

const formRequestsSubscribeNoop = () => () => undefined;
const FORM_REQUESTS_EMPTY: import("happy-desktop-state").HappyAgentFormRequestsSnapshot = {
    forms: new Map(),
    summaries: new Map(),
    sending: new Set(),
    failures: new Map(),
};
const formRequestsSnapshotNoop = () => FORM_REQUESTS_EMPTY;

/** The unread mentions of the reader in each task, its own conversation's and its subtasks'. */
function taskMentionsOf(reads: HappyAgentConversationReadsSnapshot): ReadonlyMap<string, number> {
    const totals = new Map<string, number>();
    for (const read of reads.reads.values())
        if (read.taskId !== null && read.mentions > 0)
            totals.set(read.taskId, (totals.get(read.taskId) ?? 0) + read.mentions);
    return totals;
}

/** The rows of a section with the mentions of the reader each one holds counted on it. */
function sidebarMentionsCount(
    sections: readonly SidebarSection[],
    mentionsOf: (rowId: string) => number,
): SidebarSection[] {
    return sections.map((section) => {
        let changed = false;
        const items = section.items.map((item) => {
            if (item.kind === "section") return item;
            const mentions = mentionsOf(item.id);
            if (mentions === 0) return item;
            changed = true;
            return { ...item, badge: mentions, badgeTone: "accent" as const, badgeMention: true };
        });
        return changed ? { ...section, items } : section;
    });
}

/**
 * The reader's joined tasks, under the Recent heading below the bots, in the
 * reader's own order. The host puts a task they make, join or write in at the
 * top. Each is
 * a bot's row with its owner's face, and its delegated subtasks nest under it
 * exactly as a bot's do. The caller leaves the section out while the list
 * is empty.
 */
function happyAgentTasksSection(
    happyAgent: AppHappyAgentEntry,
    titleShimmerEnabled: boolean,
    subtasks: SubtaskRows,
): SidebarSection {
    // The heading keeps its shape once the machine has been seen: an outage,
    // such as an update restarting it, disables its controls rather than
    // taking them away, so the rows below do not move.
    const materialized = happyAgent.session !== undefined;
    const offline = happyAgent.status !== "connected";
    return {
        id: happyAgentTasksSectionId(happyAgent.id),
        label: t().app.palette.recent,
        items: tasksShown({
            tasks: happyAgentSidebarTree(happyAgent).tasks,
            ...(happyAgent.taskVisiting === undefined
                ? {}
                : { taskVisiting: happyAgent.taskVisiting }),
        })
            .flatMap((task) => taskSidebarItems(happyAgent, task, titleShimmerEnabled, subtasks))
            .map((item) => ({
                ...item,
                id: happyAgentItemId(happyAgent.id, item.id),
                ...happyAgentSidebarItemAvailability(item, happyAgent),
            })),
        // The New task row under Search is the main way to make a task; the
        // heading's + makes one on this machine and shows only on hover. The
        // chord stays on the row. Task search is available through the
        // global search controls.
        ...(materialized && happyAgentTaskCreateSupported(happyAgent)
            ? {
                  action: {
                      disabled: offline,
                      icon: "plus" as const,
                      label: t().app.newTabFlow.title,
                      reveal: "hover" as const,
                  },
              }
            : {}),
    };
}

/**
 * Whether this Happy Agent has tasks at all. The task routes first shipped in
 * `HAPPY_AGENT_TASKS_VERSION`; a machine that reported an older version, or
 * none yet, shows the Tasks section only if it already listed tasks.
 */
function happyAgentTasksSupported(happyAgent: AppHappyAgentEntry): boolean {
    return (
        happyAgent.taskVisiting !== undefined ||
        (happyAgent.tasks?.length ?? 0) > 0 ||
        happyAgentVersionAtLeast(happyAgent.version, HAPPY_AGENT_TASKS_VERSION)
    );
}

/** Whether this Happy Agent makes and renames tasks: `HAPPY_AGENT_TASK_CREATE_VERSION` onwards. */
function happyAgentTaskCreateSupported(happyAgent: AppHappyAgentEntry): boolean {
    return happyAgentVersionAtLeast(happyAgent.version, HAPPY_AGENT_TASK_CREATE_VERSION);
}

/** The tones a person's caret can wear in a shared document. */
const PERSON_TONES = ["violet", "ember", "mint", "ocean", "rose", "amber"] as const;

/**
 * The reader as everyone else in a shared document sees their caret: their
 * name, and a tone fixed by who they are, so it is the same in every document
 * and every window.
 */
export function documentUserOf(catalog: HappyAgentSurfaceCatalogSnapshot): DocumentEditorUser {
    const userId = catalog.viewer?.userId ?? null;
    const person = userId === null ? catalog.profile : catalog.users.get(userId);
    let hash = 0;
    for (const character of userId ?? "") hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
    return {
        name: person?.name ?? t().app.who.someone,
        tone: PERSON_TONES[hash % PERSON_TONES.length]!,
    };
}

/**
 * Who is in a Surface, by name and face. The standalone person has no user
 * ID and is named by the profile; a teammate the catalog has not learned yet
 * is still counted, by a placeholder name.
 */
function surfaceMembersView(
    catalog: HappyAgentSurfaceCatalogSnapshot,
    surface: HappyAgentSurface,
): HappyAgentSurfaceMemberView[] {
    return surface.members.map((member) => {
        const person = member.userId === null ? catalog.profile : catalog.users.get(member.userId);
        return {
            key: member.userId ?? "standalone",
            name: person?.name ?? (member.userId === null ? t().app.who.you : t().app.who.someone),
            ...(person?.photo ? { photo: person.photo } : {}),
            ...(member.userId === null ? {} : { userId: member.userId }),
        };
    });
}

/** A Surface as every view of it shows it, from the catalog it is listed in. */
function surfaceViewOf(
    catalog: HappyAgentSurfaceCatalogSnapshot,
    surface: HappyAgentSurface,
): HappyAgentSurfaceView {
    // A Surface that credits nobody names no creator, and nor does one whose
    // creator the catalog has not read yet: the name appears once, as itself.
    const creator =
        surface.creatorUserId === null ? undefined : catalog.users.get(surface.creatorUserId);
    return {
        name: surfaceLabel(surface),
        ...(surface.image ? { image: surface.image } : {}),
        type: surface.type,
        ...(creator === undefined
            ? {}
            : {
                  creator: {
                      name: creator.name ?? t().app.who.someone,
                      ...(creator.photo ? { photo: creator.photo } : {}),
                      ...(surface.creatorUserId === null ? {} : { userId: surface.creatorUserId }),
                  },
              }),
        members: surfaceMembersView(catalog, surface),
    };
}

/** The bots and tasks a reference Surface's page names what it points at from. */
interface SurfacePlaces {
    readonly bots: readonly HappyAgentBot[];
    readonly tasks: readonly HappyAgentTask[];
}

function surfacePlacesOf(happyAgent: AppHappyAgentEntry | undefined): SurfacePlaces {
    return { bots: happyAgent?.bots ?? [], tasks: happyAgent?.tasks ?? [] };
}

/**
 * What a Surface is called: an artifact, bot, or task kept among the
 * Surfaces goes by its own current name while the reader can see it, and by
 * the label it was kept under otherwise.
 */
function surfaceLabel(surface: HappyAgentSurface): string {
    return surface.target?.state === "available" ? surface.target.name : surface.name;
}

/** The bot's, task's, or subtask's row menu, led by its own window and the link to its agent. */
function rowAgentLinkMenuItems(
    happyAgent: AppHappyAgentEntry,
    rowId: string,
    items: MenuItem[],
    windowOffered: boolean,
): MenuItem[] {
    const tasks = happyAgent.tasks ?? [];
    const agentId = rowAgentId(happyAgent.bots, tasks, rowId);
    const noun =
        agentId === undefined ? undefined : agentNounOf(happyAgent.bots, tasks, agentId, false);
    const lead: MenuItem[] = [
        ...(windowOffered && agentId !== undefined ? [chatWindowOpenMenuItem()] : []),
        ...(agentId !== undefined &&
        noun !== undefined &&
        agentLink(happyAgent, agentId, noun) !== undefined
            ? [agentLinkCopyMenuItem(noun)]
            : []),
    ];
    if (lead.length === 0) return items;
    return [...lead, ...(items.length > 0 ? ([{ kind: "separator" }] as const) : []), ...items];
}

/**
 * The fixed destinations lead the sidebar, under no heading. Activity comes
 * before Artifacts, which holds documents, todo lists, calendars and Spaces. Then
 * Automations, where the server has automata, which unfold under it while one
 * is open, and Pipelines, where the server runs them. A machine's plugins are in Settings,
 * not here. The reader's Surfaces have no rows:
 * they open from links, ⌘K, and where they are made. A refused join — one
 * that opening a Surface asked for — is stated under the group, until the
 * next act on a Surface.
 */
function happyAgentTopSection(
    happyAgentId: string,
    happyAgent: AppHappyAgentEntry | undefined,
    catalog: HappyAgentSurfaceCatalogSnapshot,
    feedUnread: number,
    activitiesLive: number,
    pipelinesAvailable: boolean,
    automata: import("happy-desktop-state").HappyAgentAutomataSnapshot,
    automatonOpen: boolean,
    widgetsAvailable: boolean,
    /** Which of the handbook, memory and files pages the server offers. */
    places: SidebarPlaces,
): SidebarSection {
    const failure = catalog.failure?.action === "join" ? catalog.failure : undefined;
    const refused =
        failure === undefined
            ? undefined
            : catalog.surfaces.find((surface) => surface.id === failure.surfaceId)?.name;
    return {
        id: happyAgentSurfacesSectionId(happyAgentId),
        ...(failure === undefined
            ? {}
            : {
                  error: t().app.rows.joinFailed({
                      name: refused ?? t().app.rows.thisSurface,
                      error: failure.error.message,
                  }),
              }),
        items: [
            {
                ...feedSidebarItem(),
                ...(feedUnread > 0 ? { badge: feedUnread } : {}),
                ...(activitiesLive > 0
                    ? { meta: t().app.rows.live({ count: activitiesLive }) }
                    : {}),
            },
            artifactsSidebarItem(),
            ...(widgetsAvailable ? [widgetsSidebarItem()] : []),
            ...(places.handbook ? [handbookSidebarItem()] : []),
            ...(places.memory ? [memorySidebarItem()] : []),
            ...(places.files ? [filesSidebarItem()] : []),
            ...automataSidebarItems(
                automata,
                automatonOpen,
                happyAgent?.session?.team?.(),
                happyAgent?.chiefOfStaffName,
            ),
            ...(pipelinesAvailable && happyAgent?.session?.pipelines?.()
                ? [pipelinesSidebarItem()]
                : []),
        ],
    };
}

/**
 * Every entry the new sidebar can draw for the addressed server, by layout
 * key, built from the same rows the old sidebar's sections hold, so a row
 * looks and behaves the same wherever it stands.
 */
function sidebarLayoutEntriesOf(
    happyAgent: AppHappyAgentEntry,
    titleShimmerEnabled: boolean,
    projectsVisibility: ProjectsVisibilitySnapshot,
    attention: HappyAgentAttentionSnapshot,
    subtasks: SubtaskRows,
    top: SidebarSection,
    messaging: HappyMessagingSnapshot,
    automata: import("happy-desktop-state").HappyAgentAutomataSnapshot,
    navigation: import("happy-desktop-state").SpaceNavigation,
    /** Every item the shown space holds, so a Happy Space kept there draws even when not open here. */
    placed: readonly HappyAgentSidebarItemKey[],
    /** What people shared with the reader, whose titles name what is not loaded here. */
    shared: ReadonlyMap<HappyAgentSidebarItemKey, HappyAgentSidebarShared>,
    /** The server's live widgets, which a `widget:` entry draws as its card. */
    widgets: ReadonlyMap<string, import("happy-desktop-state").HappyAgentWidget>,
): SidebarLayoutEntries {
    const blocks = new Map<HappyAgentSidebarItemKey, readonly SidebarItem[]>();
    const listed: HappyAgentSidebarItemKey[] = [];
    const add = (key: HappyAgentSidebarItemKey, block: readonly SidebarItem[], lists: boolean) => {
        if (blocks.has(key)) return;
        blocks.set(key, block);
        if (lists) listed.push(key);
    };
    // The window's own places, which every space starts with pinned.
    for (const item of top.items) {
        if ((item.depth ?? 0) > 0) continue;
        if (item.id === FEED_ITEM) add("nav:activity", [item], false);
        else if (item.id === ARTIFACTS_ITEM) add("nav:artifacts", [item], false);
        else if (item.id === PIPELINES_ITEM) add("nav:pipelines", [item], false);
        else if (item.id === WIDGETS_ITEM) add("nav:widgets", [item], false);
        else if (item.id === HANDBOOK_ITEM) add("nav:handbook", [item], false);
        else if (item.id === MEMORY_ITEM) add("nav:memory", [item], false);
        else if (item.id === FILES_ITEM) add("nav:files", [item], false);
    }
    const bots = sidebarBots(happyAgent);
    for (const block of sidebarLayoutBlocksOf(
        happyAgentBotsSection(
            happyAgent,
            bots,
            titleShimmerEnabled,
            projectsVisibility,
            attention,
            subtasks,
        ).items,
    )) {
        const workspaceId = happyAgentItemParse(block[0]!.id).id;
        const bot = bots.find((entry) => entry.workspaceId === workspaceId);
        if (bot) add(`bot:${bot.id}`, block, true);
    }
    if (happyAgentTasksSupported(happyAgent)) {
        const tasks = tasksShown(happyAgent);
        for (const block of sidebarLayoutBlocksOf(
            happyAgentTasksSection(happyAgent, titleShimmerEnabled, subtasks).items,
        )) {
            const workspaceId = happyAgentItemParse(block[0]!.id).id;
            const task = tasks.find((entry) => entry.workspaceId === workspaceId);
            if (task) add(`task:${task.id}`, block, true);
        }
    }
    for (const section of messagingSections(messaging))
        for (const item of section.items) {
            const channelId = item.id.startsWith("messaging:")
                ? item.id.slice("messaging:".length)
                : undefined;
            if (channelId) add(`channel:${channelId}`, [item], true);
        }
    for (const section of openedSpaceSections(navigation))
        for (const item of section.items)
            if (item.id.startsWith("space:")) add(item.id as `space:${string}`, [item], false);
    for (const key of placed) {
        if (!key.startsWith("space:") || blocks.has(key)) continue;
        const label =
            navigation.titles.get(key.slice("space:".length)) ||
            shared.get(key)?.title ||
            t().app.spaces.space;
        const imageUrl = navigation.avatars.get(key.slice("space:".length));
        add(
            key,
            [
                {
                    id: key,
                    label,
                    kind: "project",
                    ...(imageUrl ? { imageUrl } : { icon: "space", tint: "indigo" }),
                },
            ],
            false,
        );
    }
    // Automata join recents once opened, each a row of its own.
    for (const item of automataSidebarItems(
        automata,
        true,
        happyAgent.session?.team?.(),
        happyAgent.chiefOfStaffName,
    ).slice(1))
        if (item.id.startsWith("automaton:"))
            add(item.id as `automaton:${string}`, [{ ...item, depth: 0 }], false);
    // One shared with the reader that the list has not read yet is named as
    // the share names it, and wears its placeholder face.
    for (const key of placed) {
        if (!key.startsWith("automaton:") || blocks.has(key)) continue;
        const title = shared.get(key)?.title;
        if (!title) continue;
        const automatonId = key.slice("automaton:".length);
        add(
            key,
            [
                {
                    id: key,
                    label: title,
                    kind: "project",
                    initials: ownerInitials(title),
                    placeholderSeed: automatonId,
                },
            ],
            false,
        );
    }
    // A widget the space holds is drawn as its live card; a deleted one is not drawn.
    for (const key of placed) {
        if (!key.startsWith("widget:") || blocks.has(key)) continue;
        const widget = widgets.get(key.slice("widget:".length));
        if (!widget) continue;
        add(
            key,
            [{ id: key, label: widget.name, kind: "widget", icon: "widget", tint: "orange" }],
            false,
        );
    }
    // Widgets is no space's default pin, so this window shows it with the
    // pins itself until the reader places it or takes it out.
    return { blocks, listed, navShown: blocks.has("nav:widgets") ? ["nav:widgets"] : [] };
}

/**
 * Opens the conversation of the agent an activity belongs to: a bot's, a
 * task's, or a subtask's the sidebar lists. Any other agent, such as a
 * helper, has no conversation to open here.
 */
function activityAgentDestination(
    happyAgent: AppHappyAgentEntry,
    agentId: string,
): { readonly groupId: string; readonly chatId: string } | undefined {
    const tasks = tasksShown(happyAgent);
    const root =
        happyAgent.bots.find((bot) => bot.conversation.id === agentId) ??
        tasks.find((task) => task.conversation.id === agentId);
    if (root) return { groupId: root.workspaceId, chatId: root.conversation.id };
    const subtask = happyAgentBotSubtasks([...happyAgent.bots, ...tasks]).find(
        (task) => task.conversation.id === agentId,
    );
    return subtask && { groupId: subtask.workspaceId, chatId: subtask.conversation.id };
}

/**
 * Where selecting one of a Happy Agent's sidebar rows goes: the group it addresses and the
 * conversation that opens there, if any. Nothing for a bot still being made.
 */
/**
 * Where a row's oldest unread mention of the reader is, to open the row at it
 * rather than at its newest message: a task's may be in any conversation of
 * it, its membership naming the one to go to first.
 */
function rowMentionTarget(
    happyAgent: AppHappyAgentEntry,
    rowId: string,
    reads: HappyAgentConversationReadsSnapshot,
): { readonly groupId: string; readonly chatId: string; readonly messageId: string } | undefined {
    if (reads.availability !== "available") return undefined;
    const destination = rowDestination(happyAgent, rowId);
    if (destination?.chatId === undefined) return undefined;
    const task = tasksShown(happyAgent).find((entry) => entry.workspaceId === rowId);
    const candidates =
        task === undefined
            ? [destination.chatId]
            : [
                  task.conversation.unreadMentionAgentId,
                  task.conversation.id,
                  ...[...reads.reads.values()]
                      .filter((read) => read.taskId === task.id)
                      .map((read) => read.agentId),
              ];
    for (const agentId of candidates) {
        if (agentId === undefined) continue;
        const read = reads.reads.get(agentId);
        if (read === undefined || read.mentions === 0 || read.firstMentionId === null) continue;
        // A subtask's conversation opens in its own group, as its row does.
        const subtask = happyAgentBotSubtasks([...happyAgent.bots, ...tasksShown(happyAgent)]).find(
            (entry) => entry.conversation.id === agentId,
        );
        return {
            groupId: subtask?.workspaceId ?? destination.groupId,
            chatId: agentId,
            messageId: read.firstMentionId,
        };
    }
    return undefined;
}

function rowDestination(
    happyAgent: AppHappyAgentEntry,
    rowId: string,
): { readonly groupId: string; readonly chatId: string | undefined } | undefined {
    const tasks = tasksShown(happyAgent);
    const subtask = happyAgentBotSubtasks([...happyAgent.bots, ...tasks]).find(
        (task) => task.conversation.id === rowId,
    );
    if (subtask) return { groupId: subtask.workspaceId, chatId: subtask.conversation.id };
    const task = tasks.find((entry) => entry.workspaceId === rowId);
    if (task) return { groupId: task.workspaceId, chatId: task.conversation.id };
    const bot = happyAgent.bots.find((entry) => entry.workspaceId === rowId);
    if (bot) return { groupId: bot.workspaceId, chatId: bot.conversation.id };
    // A bot still being made has no conversation to go to yet. The
    // window follows it on its own the moment the host answers.
    if (happyAgent.botsCreating?.some((entry) => entry.workspaceId === rowId)) return undefined;
    return {
        groupId: rowId,
        // A workspace that has not recorded where this project was
        // left falls back to its most recent conversation, which is
        // also what a workspace without the memory at all does.
        chatId:
            happyAgent.session?.workspace.get().groupResume?.get(rowId as HappyAgentGroupId) ??
            openGroupFind(happyAgent.projects, happyAgent.bots, happyAgent.tasks ?? [], [], rowId)
                ?.conversations[0]?.id,
    };
}

/**
 * The one sidebar act the host refused that the footer's error notice states:
 * a task's leave, move, archive, unarchive, or rename, a subtask's archive or
 * move, or a bot's archive. A refused row is back where the host keeps it, so
 * only the reason is left to say, and only while the row is still listed. A
 * refused join names a task that is not listed here at all, and is said in the
 * browse dialog that asked for it instead.
 */
function sidebarMutationFailure(
    directory: AppHappyAgentDirectorySnapshot,
    store: AppHappyAgentDirectoryStore,
): { readonly message: string; readonly dismiss: () => void } | undefined {
    for (const happyAgent of directory.happyAgents) {
        const workspace = happyAgent.session?.workspace;
        if (happyAgent.pictureFailure !== undefined)
            return {
                message: happyAgent.pictureFailure,
                dismiss: () => store.pictureFailureDismiss?.(happyAgent.id),
            };
        for (const task of happyAgent.tasks ?? []) {
            const failure = happyAgent.taskFailures?.get(task.id);
            if (failure && failure.action !== "join")
                return {
                    message: t().app.failures.task({
                        action: failure.action,
                        name: task.name,
                        error: failure.error.message,
                    }),
                    dismiss: () => workspace?.taskFailureDismiss(task.id as HappyAgentTaskId),
                };
        }
        for (const task of happyAgentBotSubtasks([
            ...happyAgent.bots,
            ...(happyAgent.tasks ?? []),
        ])) {
            const failure = happyAgent.subtaskFailures?.get(task.conversation.id);
            if (failure)
                return {
                    message: t().app.failures.subtask({
                        action: failure.action,
                        name: task.conversation.title,
                        error: failure.error.message,
                    }),
                    dismiss: () =>
                        workspace?.subtaskFailureDismiss(
                            task.conversation.id as HappyAgentSessionId,
                        ),
                };
        }
        for (const bot of happyAgent.bots) {
            const failure = happyAgent.botFailures?.get(bot.id);
            if (failure)
                return {
                    message: t().app.failures.bot({
                        action: failure.action,
                        name: bot.name,
                        error: failure.error.message,
                    }),
                    dismiss: () => workspace?.botFailureDismiss(bot.id as HappyAgentBotId),
                };
        }
    }
    return undefined;
}

function happyAgentProjectsSection(
    happyAgent: AppHappyAgentEntry,
    titleShimmerEnabled: boolean,
    /**
     * The window's folding record, when it keeps one. The whole Projects list
     * folds under its own heading the way a project folds its worktrees, kept
     * in the same record by the section's id; a window that remembers no
     * folding offers no control to fold.
     */
    folded?: ReadonlySet<string>,
): SidebarSection {
    const id = happyAgentSectionId(happyAgent.id);
    const hidden = folded?.has(id) === true;
    const signIn = happyAgent.signIn ? happyAgentSignInEmpty(happyAgent.signIn) : undefined;
    // An empty list says what a wanted sign-in is about on its own.
    const signInSaid = signIn !== undefined && happyAgent.projects.length === 0 && !hidden;
    return {
        id,
        // Which machine this is belongs to the connection rail and the window,
        // not to a heading over the list: the heading names the kind of thing
        // beneath it, the way "Bots" does above.
        label: t().app.view.projects,
        items: hidden
            ? []
            : happyAgentSidebarTree(happyAgent)
                  .projects.flatMap((entry) => sidebarItems(entry, titleShimmerEnabled))
                  .map((item) => ({
                      ...item,
                      id: happyAgentItemId(happyAgent.id, item.id),
                      ...happyAgentSidebarItemAvailability(item, happyAgent),
                  })),
        // The heading stays, so the list can always be shown again from it.
        ...(folded === undefined
            ? {}
            : {
                  secondaryAction: {
                      icon: hidden ? ("eye" as const) : ("eye-off" as const),
                      label: hidden ? t().app.view.showProjects : t().app.view.hideProjects,
                      reveal: "hover" as const,
                  },
              }),
        // Project creation belongs to the Happy Agent named by this section.
        // Disabled, not removed, while a machine already seen is offline. A
        // server that wants a new sign-in offers that here instead.
        ...(happyAgent.session && signIn
            ? signIn.actionLabel
                ? {
                      action: {
                          icon:
                              happyAgent.signIn?.phase === "browser"
                                  ? ("close" as const)
                                  : ("lock" as const),
                          label: signIn.actionLabel,
                          reveal: "always" as const,
                      },
                  }
                : {}
            : happyAgent.session
              ? {
                    action: {
                        busy: happyAgent.projectAdd?.pending === true,
                        disabled: happyAgent.status !== "connected",
                        icon: "plus" as const,
                        label: t().app.view.addProject,
                        reveal: "always" as const,
                    },
                    ...(happyAgent.projectAdd?.error !== undefined
                        ? { error: happyAgent.projectAdd.error }
                        : {}),
                }
              : {}),
        // What a Happy Agent said when it failed belongs under its own heading.
        ...(happyAgent.status === "error" && happyAgent.message !== undefined && !signInSaid
            ? { error: happyAgent.message }
            : {}),
        ...(happyAgent.projects.length === 0 && !hidden
            ? {
                  empty:
                      happyAgent.status === "connected"
                          ? {
                                description: happyAgentProjectsEmptyDescription(happyAgent),
                                icon: "plus" as const,
                                title: t().app.view.noProjectsYet,
                            }
                          : // A sign-in that ended comes first: only signed in again
                            // can the server say whether it lets its member in.
                            happyAgent.signIn
                            ? happyAgentSignInEmpty(happyAgent.signIn)
                            : happyAgent.access
                              ? happyAgentAccessEmpty(happyAgent.access)
                              : {
                                    description: happyAgentEmptyDescription(happyAgent),
                                    icon: "link" as const,
                                    title: happyAgentStatusLabel(happyAgent),
                                    actionLabel: t().app.palette.openSettings,
                                },
              }
            : {}),
    };
}

/**
 * Command-number destinations prioritize the project somebody is working in:
 * its main checkout is always first, followed by its visible workspaces. Any
 * remaining digits focus other projects in the sidebar's ordinary top-to-bottom
 * Happy Agent/project order. Sidebar intersects this order with the rows it actually
 * draws, so a folded workspace consumes no number.
 */
function projectShortcutTargets(
    directory: AppHappyAgentDirectorySnapshot,
    activeHappyAgentId: string | undefined,
    activeProjectId: HappyAgentProjectId | undefined,
): readonly SidebarNumberShortcutTarget[] {
    const activeHappyAgent = directory.happyAgents.find(
        (happyAgent) => happyAgent.id === activeHappyAgentId,
    );
    const activeProject = activeHappyAgent?.projects.find(
        (project) => project.id === activeProjectId,
    );
    const target = (
        happyAgent: AppHappyAgentEntry,
        id: HappyAgentProjectId | HappyAgentWorktreeId,
    ): SidebarNumberShortcutTarget => ({
        itemId: happyAgentItemId(happyAgent.id, id),
        sectionId: happyAgentSectionId(happyAgent.id),
    });
    return [
        ...(activeHappyAgent && activeProject
            ? [
                  target(activeHappyAgent, activeProject.id),
                  ...activeProject.worktrees.map((worktree) =>
                      target(activeHappyAgent, worktree.id),
                  ),
              ]
            : []),
        ...directory.happyAgents.flatMap((happyAgent) =>
            happyAgent.projects.flatMap((project) =>
                happyAgent.id === activeHappyAgent?.id && project.id === activeProject?.id
                    ? []
                    : [target(happyAgent, project.id)],
            ),
        ),
    ];
}

/** One directory entry's unified inner-health and outer-route availability. */
function happyAgentEntryAvailability(
    happyAgent: AppHappyAgentEntry,
): HappyAgentAvailabilitySnapshot | undefined {
    if (!happyAgent.session) return undefined;
    return happyAgentAvailabilityProject(happyAgent.session.connection.get(), true, {
        status: happyAgent.status,
        ...(happyAgent.message === undefined ? {} : { message: happyAgent.message }),
    });
}

/** What names a server reached over this device's network, in words about that network. */
function happyAgentNetworkTarget(happyAgent: AppHappyAgentEntry): string {
    return happyAgent.happyCloud ? "Happy Cloud" : happyAgent.label;
}

/**
 * Why a call can't start while this server's connection is down. A failure
 * is this device's network, as its diagnosis says, never the server.
 */
function happyAgentCallUnavailable(happyAgent: AppHappyAgentEntry | undefined): string {
    if (happyAgent?.network === undefined) return t().app.view.callsOffline;
    return happyNetworkExplain(happyAgent.network, happyAgentNetworkTarget(happyAgent)).message;
}

/**
 * The sidebar's word on a remote whose connection is down: the network's
 * diagnosis where this device's network is to blame, with the way through a
 * Wi‑Fi sign-in where one may be in the way.
 */
function happyAgentConnectionOutage(happyAgent: AppHappyAgentEntry): {
    readonly status: "reconnecting";
    readonly explanation: string;
    readonly action?: { readonly label: string; readonly onSelect: () => void };
} {
    if (happyAgent.network === undefined)
        return {
            status: "reconnecting",
            explanation: t().app.view.reachingAgent,
        };
    const explained = happyNetworkExplain(happyAgent.network, happyAgentNetworkTarget(happyAgent));
    return {
        status: "reconnecting",
        explanation: t().app.view.workStaysOpen({ message: explained.message }),
        ...(explained.portalSignIn
            ? {
                  action: {
                      label: t().app.network.portalSignIn,
                      onSelect: happyNetworkPortalSignInOpen,
                  },
              }
            : {}),
    };
}

/** The primary Happy Agent backing window-wide settings and chrome. */
export function hostHappyAgent(
    directory: AppHappyAgentDirectorySnapshot,
): AppHappyAgentEntry | undefined {
    return directory.happyAgents[0];
}

/**
 * What a section says when it is standing empty because its machine has not
 * answered.
 *
 * It does not say there is nothing there. Whatever that machine holds is
 * unknown while the connection is down, and telling the reader their work is
 * gone would be a worse mistake than telling them nothing. So this says only
 * where the connection stands; the failure itself is already stated under the
 * heading, and is not repeated here.
 */
function happyAgentEmptyDescription(happyAgent: AppHappyAgentEntry): string {
    const words = t().app.view;
    if (happyAgent.status === "connecting") return words.connectingMachine;
    if (happyAgent.status === "error") return words.projectsWhenAnswers;
    return words.connectMachine;
}

/**
 * Where an empty Projects list says projects come from. A team server's
 * folders are on that server, not this computer, and its Chief of Staff can
 * set one up there.
 */
function happyAgentProjectsEmptyDescription(happyAgent: AppHappyAgentEntry): string {
    if (happyAgent.serverUrl === undefined) return t().app.view.chooseRepositoryFolder;
    return t().app.view.addRepositoryFolder({
        chief: happyAgent.chiefOfStaffName ?? t().common.chiefOfStaff,
    });
}

/**
 * What an empty section says while its server wants a new sign-in. The act is
 * signing in, offered again after a failure; while the browser is already open
 * it is cancelling that sign-in instead.
 */
/** What an empty list says for a Happy Cloud server that is not letting its member in. */
function happyAgentAccessEmpty(access: AppHappyAgentAccess): {
    readonly description: string;
    readonly icon: "lock";
    readonly title: string;
} {
    return access.state === "waitlisted"
        ? {
              description: t().app.view.waitlistDescription,
              icon: "lock",
              title: t().app.view.waitlistTitle,
          }
        : {
              description: t().app.view.serverSuspended,
              icon: "lock",
              title: t().app.view.serverUnavailableTitle,
          };
}

export function happyAgentSignInEmpty(signIn: AppHappyAgentSignIn): {
    readonly actionLabel?: string;
    readonly description: string;
    readonly icon: "lock";
    readonly title: string;
} {
    switch (signIn.phase) {
        case "required":
            return signIn.reason === "first"
                ? {
                      actionLabel: t().common.action.signIn,
                      description: t().app.view.signInDescription,
                      icon: "lock",
                      title: t().app.view.signInTitle,
                  }
                : {
                      actionLabel: t().app.view.signInAgain,
                      description: t().app.view.signInEndedDescription,
                      icon: "lock",
                      title: t().app.view.signInRequired,
                  };
        case "browser":
            return {
                actionLabel: t().common.action.cancel,
                description: signIn.host
                    ? t().app.view.finishSignInAt({ host: signIn.host })
                    : t().app.view.finishSignIn,
                icon: "lock",
                title: t().app.view.signingIn,
            };
        case "failed":
            return {
                actionLabel: t().app.view.signInAgain,
                description: signIn.message,
                icon: "lock",
                title: t().app.view.signInFailed,
            };
    }
}

function happyAgentStatusLabel(happyAgent: AppHappyAgentEntry): string {
    const words = t().app.view;
    if (happyAgent.status === "connected") return words.connected;
    if (happyAgent.status === "connecting") return words.connecting;
    return happyAgent.status === "error" ? words.notReachable : words.disconnected;
}

/**
 * The pinned row that opens the addressed Happy Agent's inbox. It belongs with the
 * pinned rows rather than under a project because the questions it collects come
 * from every session on that machine at once, and the person answering them is
 * working through a queue rather than visiting a repository.
 */
const INBOX_ITEM = "inbox";

/**
 * The row that opens the addressed Happy Agent's artifacts. It gathers from
 * every chat on the machine at once, so it sits in the sidebar's first group,
 * directly under Activity, rather than being filed under any one of them, and
 * it never moves.
 */
const ARTIFACTS_ITEM = "artifacts";

/**
 * The row that opens a Happy Cloud server's pipelines, directly under Artifacts.
 * The server runs them for the whole team rather than for any one chat, so the
 * row belongs to the machine and never moves. It is there only where the
 * server runs pipelines.
 */
const PIPELINES_ITEM = "pipelines";

/**
 * The row that opens a Happy Cloud server's widgets, the live cards agents
 * keep for everyone. It is there only where the server keeps widgets.
 */
const WIDGETS_ITEM = "widgets";

/**
 * The rows that open a Happy Cloud server's handbook, what its memory holds,
 * and every vault it keeps. Each is a page of the window: no space pins it to
 * start with, and opening one puts it in the recents, where it is pinned or
 * closed like any other entry.
 */
const HANDBOOK_ITEM = "handbook";
const MEMORY_ITEM = "memory";
const FILES_ITEM = "files";

/** Which of those pages the addressed server offers. */
interface SidebarPlaces {
    readonly handbook: boolean;
    readonly memory: boolean;
    readonly files: boolean;
}

/**
 * The row that opens the reader's feed on the addressed Happy Agent: what
 * happened there, newest change first. It heads the sidebar's first group and,
 * like Artifacts under it, never moves; it counts what the reader has not
 * looked at yet.
 */
const FEED_ITEM = "feed";

/** A subscription to nothing, for a hook whose store is absent. */
const SUBSCRIBE_NONE = (): (() => void) => () => undefined;
const ENTITY_AVATARS_NONE: import("happy-desktop-state").HappyAgentEntityAvatarsSnapshot = {};
const entityAvatarsNone = () => ENTITY_AVATARS_NONE;
const WIDGETS_SNAPSHOT_NONE = () => undefined;
/** A widget's sidebar menu entry that deletes it for everyone, after a confirmation. */
const SIDEBAR_WIDGET_MENU_DELETE = "widget:delete";
const WIDGETS_NONE: ReadonlyMap<string, import("happy-desktop-state").HappyAgentWidget> = new Map();

/** The automata of a connection without them. */
const automataNone = () => AUTOMATA_NONE;

/** The unread count of a connection without a feed: nothing to count. */
const feedUnreadStoreNone: HappyAgentFeedUnreadStore = {
    get: () => FEED_UNREAD_NONE,
    subscribe: SUBSCRIBE_NONE,
};
const FEED_UNREAD_NONE: HappyAgentFeedUnreadSnapshot = {
    availability: "unknown",
    unread: 0,
};

const CHECKOUTS_NONE: HappyAgentCheckoutsSnapshot = { status: "loading", checkouts: [] };
const checkoutsNoop = () => CHECKOUTS_NONE;
const checkoutsSubscribeNoop = () => () => undefined;
const CREATION_NONE: HappyAgentArtifactCreationSnapshot = {
    dialog: { phase: "closed" },
    refused: null,
};
const creationNoop = () => CREATION_NONE;

/**
 * Settings' own stores, for the dialogs the Activity tab opens from the rows
 * of the computer the agent runs on and the repositories it checked out, as
 * Settings › Compute and Settings › Repositories open them. Each is read only
 * while Activity is in front with a row it opens, or its dialog is up.
 */
interface ActivitySettingsDialogs {
    readonly compute?: HappyAgentComputeStore;
    readonly repositories?: HappyAgentRepositoriesStore;
    readonly policies?: HappyAgentPoliciesStore;
    readonly plugins?: HappyAgentPluginsStore;
    readonly onPluginOpen?: (pluginId: string) => void;
    /** Opens Settings › Secrets, where the team's git credentials are added. */
    readonly onSecretsOpen?: () => void;
}

/** Settings' stores for the Activity tab's dialogs, from the machine's session. */
function activitySettingsDialogsOf(
    session: {
        readonly compute?: () => HappyAgentComputeStore | undefined;
        readonly repositories?: () => HappyAgentRepositoriesStore | undefined;
        readonly policies?: () => HappyAgentPoliciesStore | undefined;
        readonly plugins?: () => HappyAgentPluginsStore | undefined;
    },
    onPluginOpen: ((pluginId: string) => void) | undefined,
    onSettingsSectionOpen: ((section: string) => void) | undefined,
): ActivitySettingsDialogs {
    const compute = session.compute?.();
    const repositories = session.repositories?.();
    const policies = session.policies?.();
    const plugins = session.plugins?.();
    return {
        ...(compute ? { compute } : {}),
        ...(repositories ? { repositories } : {}),
        ...(policies ? { policies } : {}),
        ...(plugins ? { plugins } : {}),
        ...(plugins && onPluginOpen ? { onPluginOpen } : {}),
        ...(onSettingsSectionOpen ? { onSecretsOpen: () => onSettingsSectionOpen("secrets") } : {}),
    };
}

/** A repository the Activity tab lists, with the repository it is a checkout of. */
interface ActivityRepositoryRow extends HappyAgentActivityRepository {
    /** The repository's id among the server's, whose dialog the row opens. */
    readonly repositoryId: string;
}

/**
 * The checkouts the Activity tab lists. A failed one is not listed: the tool
 * call that ran it tells the failure in the transcript.
 */
function checkoutRepositoriesOf(checkouts: readonly HappyAgentCheckout[]): ActivityRepositoryRow[] {
    return checkouts.flatMap((checkout) =>
        checkout.status === "failed" ? [] : [checkoutRepository(checkout, checkout.status)],
    );
}

/**
 * The repositories the Activity tab lists: the agent's checkouts, once the
 * server listed them. A server without checkouts names one on the agent.
 */
function activityRepositoriesOf(
    checkouts: HappyAgentCheckoutsSnapshot,
    conversation: HappyAgentConversationSnapshot,
): readonly ActivityRepositoryRow[] {
    if (checkouts.status === "ready") return checkoutRepositoriesOf(checkouts.checkouts);
    const repository = conversation.repository;
    return repository && repository.checkout !== "failed"
        ? [
              {
                  id: repository.repositoryId,
                  repositoryId: repository.repositoryId,
                  name: repository.name,
                  branch: repository.branch,
                  checkout: repository.checkout,
              },
          ]
        : [];
}

function checkoutRepository(
    checkout: HappyAgentCheckout,
    status: HappyAgentActivityRepository["checkout"],
): ActivityRepositoryRow {
    return {
        id: checkout.id,
        repositoryId: checkout.repository.id,
        name: checkout.repository.name,
        branch: checkout.branch,
        checkout: status,
        ...(checkout.access === "readOnly" ? { readOnly: true } : {}),
        ...(checkout.changes?.comparable
            ? {
                  changes: {
                      files: checkout.changes.changedFiles,
                      added: checkout.changes.insertions,
                      deleted: checkout.changes.deletions,
                  },
              }
            : {}),
    };
}

function artifactsSidebarItem(): SidebarItem {
    return {
        icon: "doc",
        tint: "purple",
        id: ARTIFACTS_ITEM,
        kind: "project",
        label: t().app.rows.artifacts,
        reorderable: false,
    };
}

function widgetsSidebarItem(): SidebarItem {
    return {
        icon: "widget",
        tint: "orange",
        id: WIDGETS_ITEM,
        kind: "project",
        label: t().app.widgetsHost.rowLabel,
        reorderable: false,
    };
}

function handbookSidebarItem(): SidebarItem {
    return {
        icon: "book",
        tint: "orange",
        id: HANDBOOK_ITEM,
        kind: "project",
        label: t().app.handbook.handbook,
        reorderable: false,
    };
}

function memorySidebarItem(): SidebarItem {
    return {
        icon: "memory",
        tint: "indigo",
        id: MEMORY_ITEM,
        kind: "project",
        label: t().app.rows.memory,
        reorderable: false,
    };
}

function filesSidebarItem(): SidebarItem {
    return {
        icon: "vault",
        tint: "blue",
        id: FILES_ITEM,
        kind: "project",
        label: t().app.rows.files,
        reorderable: false,
    };
}

function pipelinesSidebarItem(): SidebarItem {
    return {
        icon: "pipeline",
        tint: "teal",
        id: PIPELINES_ITEM,
        kind: "project",
        label: t().app.rows.pipelines,
        reorderable: false,
    };
}

/**
 * What `routeContent` answers when the window shows Activity, which
 * `feedViews` draws beside the route so it outlives it.
 */
const FEED_ROUTED: ReactNode = <Fragment />;

function feedSidebarItem(): SidebarItem {
    return {
        icon: "feed",
        tint: "red",
        id: FEED_ITEM,
        kind: "project",
        label: t().app.rows.activity,
        reorderable: false,
    };
}

/**
 * The workspace window. It owns no product state: it subscribes to the directory
 * of Happy Agents, renders their projects as one sidebar, and hands the addressed Happy Agent's
 * own stores to the surface below. A Happy Agent that is still connecting, or one the
 * reader has disconnected from, keeps the sidebar and states itself in the
 * content area instead of taking the window away.
 */
export function AppHappyAgentView(props: AppHappyAgentViewProps) {
    // Identity contract: a view with no window stack keeps one place store
    // for its whole mounted lifetime, as a stack would.
    const ownPlace = useMemo(() => happyAgentWorkspacePlaceStoreCreate(), []);
    const workspacePlace = props.workspacePlace ?? ownPlace;
    const directory = useSyncExternalStore(
        props.happyAgents.subscribe,
        props.happyAgents.get,
        props.happyAgents.get,
    );
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    // Read through a store that never changes when the host supplies none, so
    // the hook order does not depend on whether one was supplied.
    const settingsStore = props.settings ?? settingsStoreNone;
    const settings = useSyncExternalStore(
        settingsStore.subscribe,
        settingsStore.get,
        settingsStore.get,
    );
    // Likewise for the footer's keep-awake control, which can be absent
    // without the hook order depending on it.
    const keepAwakeStore = props.keepAwake ?? keepAwakeStoreNone;
    const keepAwake = useSyncExternalStore(
        keepAwakeStore.subscribe,
        keepAwakeStore.get,
        keepAwakeStore.get,
    );
    const statusBarStore = props.statusBar ?? statusBarStoreNoop;
    const consoleWatchStore = props.consoleWatch ?? consoleWatchStoreNoop;
    const consoleWatch = useSyncExternalStore(
        consoleWatchStore.subscribe,
        consoleWatchStore.get,
        consoleWatchStore.get,
    );
    const fileDownloads = useSyncExternalStore(
        fileDownloadsStore.subscribe,
        fileDownloadsStore.get,
        fileDownloadsStore.get,
    );
    const statusBar = useSyncExternalStore(
        statusBarStore.subscribe,
        statusBarStore.get,
        statusBarStore.get,
    );
    const titleShimmerStore = props.titleShimmer ?? titleShimmerStoreNoop;
    const titleShimmerEnabled = useSyncExternalStore(
        titleShimmerStore.subscribe,
        titleShimmerStore.get,
        titleShimmerStore.get,
    ).titleShimmerEnabled;
    const notificationsStore = props.notifications ?? desktopNotificationsStoreNoop;
    const subtaskUnreadShown = useSyncExternalStore(
        notificationsStore.subscribe,
        notificationsStore.get,
        notificationsStore.get,
    ).subtaskUnreadShown;
    // The order the reader arranged the pinned rows in belongs to the window
    // rather than to any one Happy Agent, so a machine going away rearranges nothing.
    const experimentsStore = props.experiments ?? experimentsStoreNoop;
    // The inbox and folders are still being built, so they are offered only to
    // a reader who has asked for unfinished work in settings. The switch is
    // read here so their routes, sidebar rows, and dialogs cannot disagree
    // about whether the surfaces exist.
    const experimental = useSyncExternalStore(
        experimentsStore.subscribe,
        experimentsStore.get,
        experimentsStore.get,
    );
    // Each connection follows its authenticated reader's Projects preference.
    const projectsVisibilityStore = props.projectsVisibility ?? projectsVisibilityStoreNoop;
    const projectsVisibility = useSyncExternalStore(
        projectsVisibilityStore.subscribe,
        projectsVisibilityStore.get,
        projectsVisibilityStore.get,
    );
    const navigationOrderStore = props.navigationOrder ?? happyAgentNavigationOrderStoreNoop;
    const navigationOrder = useSyncExternalStore(
        navigationOrderStore.subscribe,
        navigationOrderStore.get,
        navigationOrderStore.get,
    );
    // Which projects and folders the reader folded shut. Like the order above it
    // this belongs to the window: a machine going away must not unfold the tree
    // somebody arranged, and coming back must not fold it again.
    const sidebarCollapseStore = props.sidebarCollapse ?? happyAgentSidebarCollapseStoreNoop;
    const sidebarCollapse = useSyncExternalStore(
        sidebarCollapseStore.subscribe,
        sidebarCollapseStore.get,
        sidebarCollapseStore.get,
    );
    // Which bots the reader muted or hid. Each machine keeps the reader's own
    // choices, and the window keeps its last copy of them, so a machine
    // dropping off neither unmutes nor reveals one.
    const attentionStore = props.attention ?? happyAgentAttentionStoreNoop;
    const attention = useSyncExternalStore(
        attentionStore.subscribe,
        attentionStore.get,
        attentionStore.get,
    );
    const sidebarVisibilityStore = props.sidebarVisibility ?? happyAgentSidebarVisibilityStoreNoop;
    const sidebarVisibility = useSyncExternalStore(
        sidebarVisibilityStore.subscribe,
        sidebarVisibilityStore.get,
        sidebarVisibilityStore.get,
    );
    // The palette is opened from anywhere in the window, so the key that opens
    // it is bound here rather than inside a workspace. Only whether it is open
    // is read here: what it holds is the palette's own business, and reading
    // the query at this level would re-render the whole window per keystroke.
    const commandPaletteStore = props.commandPalette ?? commandPaletteStoreNoop;
    const commandPaletteOpen = useSyncExternalStore(
        commandPaletteStore.subscribe,
        () => commandPaletteStore.get().open,
        () => commandPaletteStore.get().open,
    );
    const gptLiveStore = props.gptLive ?? gptLiveStoreNoop;
    const { voiceFocus, callHeld: gptLiveCallHeld } = useSyncExternalStore(
        gptLiveStore.subscribe,
        () => gptLiveWindowView(gptLiveStore),
        () => gptLiveWindowView(gptLiveStore),
    );
    const windowStateStore = props.windowState ?? happyAgentWindowStoreNoop;
    const windowState = useSyncExternalStore(
        windowStateStore.subscribe,
        windowStateStore.get,
        windowStateStore.get,
    );
    const active =
        directory.happyAgents.find((happyAgent) => happyAgent.id === props.happyAgentId) ??
        directory.happyAgents[0] ??
        undefined;
    const viewerId = happyAgentOwnerAuthor.id;
    const activeAvailability = active ? happyAgentEntryAvailability(active) : undefined;
    const addressedProject =
        active && props.groupId ? rowOwnerFind(active.projects, props.groupId)?.project : undefined;
    const shortcutProject = activeAvailability?.online ? addressedProject : undefined;
    const workspaceCreateTarget =
        active && shortcutProject?.lifecycle.phase === "ready"
            ? { projectId: shortcutProject.id, happyAgentId: active.id }
            : undefined;
    // Cmd-N makes a task where the New task row under Search does: on the
    // machine on screen, once it is up and new enough to make them. Anywhere
    // else the chord is left alone rather than answered with an error.
    const taskCreateTarget =
        active?.session?.workspace &&
        activeAvailability?.online === true &&
        props.onTaskCreateOpen &&
        happyAgentTaskCreateSupported(active)
            ? active.id
            : undefined;
    const activeHappyAgentOnline = (): boolean => {
        const current = props.happyAgents.get();
        const happyAgent =
            current.happyAgents.find((entry) => entry.id === props.happyAgentId) ??
            current.happyAgents[0] ??
            undefined;
        return happyAgent ? (happyAgentEntryAvailability(happyAgent)?.online ?? false) : false;
    };
    const happyAgentOf = (happyAgentId: string) =>
        directory.happyAgents.find((happyAgent) => happyAgent.id === happyAgentId);
    /** Open immediately. The workspace owns joining and restoring the addressed task. */
    const taskOpen = (taskId: HappyAgentTaskId): void => {
        if (!active?.session) return;
        const list = active.session.workspace.get().list;
        const task =
            list.tasks.find((entry) => entry.id === taskId) ??
            list.taskDirectory.find((entry) => entry.id === taskId) ??
            list.tasksArchived.find((entry) => entry.id === taskId);
        if (task) props.onChatSelect(active.id, task.workspaceId, task.conversation.id);
    };
    /**
     * Opens a live artifact's page from the Artifacts page as a browser tab
     * beside the conversation the reader is in, and shows that conversation.
     * Absent with no conversation to sit beside.
     */
    const artifactLiveTabOpen = ((): ArtifactLiveTabOpen | undefined => {
        const session = active?.session;
        const address = session?.workspace.get().address;
        const groupId = address?.groupId;
        const conversationId = address?.conversationId;
        if (!session || !active || groupId === undefined || conversationId === undefined)
            return undefined;
        return (artifactId, live, title) => {
            if (session.workspace.panel.artifactBrowserOpen(artifactId, live, title))
                props.onChatSelect(active.id, groupId, conversationId);
        };
    })();
    /**
     * Opens an artifact named outside a conversation: the command palette, the
     * sidebar, the feed, the artifacts list. A live artifact is a web page, so
     * it opens as a browser tab beside the conversation the reader is in, and
     * the window shows that conversation. Anything else, or a live artifact
     * with no conversation to sit beside, opens the artifact's own page.
     */
    const artifactOpen = props.onArtifactOpen
        ? (happyAgentId: string, artifactId: string): void => {
              const pageOpen = () => props.onArtifactOpen!(happyAgentId, artifactId);
              const session = happyAgentOf(happyAgentId)?.session;
              const address = session?.workspace.get().address;
              const groupId = address?.groupId;
              const conversationId = address?.conversationId;
              if (!session?.artifacts || groupId === undefined || conversationId === undefined) {
                  pageOpen();
                  return;
              }
              artifactBesideOpen({
                  artifacts: session.artifacts,
                  panel: session.workspace.panel,
                  artifactId: artifactId as HappyAgentArtifactId,
                  otherwise: pageOpen,
                  liveOpened: () => props.onChatSelect(happyAgentId, groupId, conversationId),
              });
          }
        : undefined;
    // The pinned row carries a live count, so the window subscribes to the
    // addressed Happy Agent's inbox whether or not the inbox itself is open: the point of
    // the count is to be seen while the reader is doing something else.
    const inboxStore = active?.session?.inbox ?? happyAgentInboxStoreNoop;
    const inbox = useSyncExternalStore(inboxStore.subscribe, inboxStore.get, inboxStore.get);
    const daemonStore = props.daemon ?? sidebarDaemonStoreNoop;
    const daemon = useSyncExternalStore(daemonStore.subscribe, daemonStore.get, daemonStore.get);
    const inboxPending = inbox.pending.length;
    // The Feed row counts what the reader has not looked at on the addressed
    // Happy Agent, whether or not the feed is open: like the inbox's count,
    // it is there to be seen while the reader is doing something else.
    const feedUnreadStore = active?.session?.feed?.unread() ?? feedUnreadStoreNone;
    const feedUnread = useSyncExternalStore(
        feedUnreadStore.subscribe,
        () => feedUnreadStore.get().unread,
        () => feedUnreadStore.get().unread,
    );
    // Where the server keeps an inbox, the row counts what concerns the reader
    // directly, Activity's "For you", rather than everything new on the team.
    const activityInboxStore = active?.session?.activityInbox?.();
    const inboxUnread = useSyncExternalStore(
        activityInboxStore?.subscribe ?? PINS_SUBSCRIBE_NONE,
        () => activityInboxStore?.get().unread,
        () => activityInboxStore?.get().unread,
    );
    // The Activity row says how many bots' and tasks' activities are live, on a server that keeps them.
    const activitiesLiveStore = active?.session?.activities?.()?.live();
    const activitiesLiveCount = () => {
        const live = activitiesLiveStore?.get();
        if (live?.availability !== "available") return 0;
        let count = 0;
        for (const activity of live.items.values()) if (activityIsRoot(activity)) count += 1;
        return count;
    };
    const activitiesLive = useSyncExternalStore(
        activitiesLiveStore?.subscribe ?? SUBSCRIBE_NONE,
        activitiesLiveCount,
        activitiesLiveCount,
    );
    // The server's widgets: the Widgets row, the sidebar's widget cards, and
    // the Widgets page all draw this one store.
    const widgetsStore = active?.session?.widgets?.()?.list();
    const widgetsSnapshot = useSyncExternalStore(
        widgetsStore?.subscribe ?? SUBSCRIBE_NONE,
        widgetsStore?.get ?? WIDGETS_SNAPSHOT_NONE,
        widgetsStore?.get ?? WIDGETS_SNAPSHOT_NONE,
    );
    const widgetsAvailable = widgetsSnapshot?.availability === "available";
    const memoryAvailable = useFeatureAvailable(active, "memory");
    // The handbook where the server keeps one, memory where its plugin is
    // installed, and the vaults on Happy Cloud.
    const sidebarPlaces: SidebarPlaces = {
        handbook: active?.session?.handbook?.() !== undefined,
        memory: active?.happyCloud === true && memoryAvailable,
        files: active?.session?.surfaces !== undefined && active.happyCloud === true,
    };
    // A widget's card opens links and copies text, wherever it is drawn.
    const widgetActions = happyAgentWidgetActions(
        genUiInlineHostCreate({
            linkOpen: (url) =>
                isHappyUrl(url)
                    ? props.onHappyLinkOpen?.(url)
                    : (props.onExternalLinkOpen ?? openExternalLink)(url),
        }),
    );
    /** Whether the reader may delete a widget: its creator or a server owner. The server decides. */
    const widgetDeletable = (widget: import("happy-desktop-state").HappyAgentWidget): boolean =>
        messaging.owner ||
        (widget.createdByUserId !== null && widget.createdByUserId === messaging.viewerId);
    const widgetDeleteConfirm =
        widgetsSnapshot?.deleteConfirm == null
            ? undefined
            : widgetsSnapshot.items.get(widgetsSnapshot.deleteConfirm);
    const widgetsHost: AppWidgetsHost | undefined = widgetsStore
        ? {
              store: widgetsStore,
              actions: widgetActions,
              open: (widgetId) => props.onWidgetsOpen?.(active?.id ?? props.happyAgentId, widgetId),
          }
        : undefined;
    // Pipelines the person uninstalled leave this window as they uninstall
    // them, wherever they do; the router leaves an open one.
    const pipelinesAvailable = useFeatureAvailable(active, "pipelines");
    const spaces = active?.session?.spaces?.();
    const navigation = useSyncExternalStore(
        spaces?.subscribe ?? spaceSubscribeNone,
        spaces?.get ?? spaceNavigationNone,
        spaces?.get ?? spaceNavigationNone,
    );
    // The addressed server's automata, for the sidebar's Automations row and
    // an automaton's page.
    const automataStore = active?.session?.automata?.()?.list();
    const automata = useSyncExternalStore(
        automataStore?.subscribe ?? SUBSCRIBE_NONE,
        automataStore?.get ?? automataNone,
        automataStore?.get ?? automataNone,
    );
    // The reader's mentions in agent conversations, counted on their rows.
    const conversationReadsStore = active?.session?.conversationReads?.();
    const conversationReads = useSyncExternalStore(
        conversationReadsStore?.subscribe ?? SUBSCRIBE_NONE,
        conversationReadsStore?.get ?? conversationReadsNone,
        conversationReadsStore?.get ?? conversationReadsNone,
    );
    // Whether the reader's account keeps subtasks out of this server's sidebar.
    const sidebarSettingsStore = active?.session?.sidebarSettings?.();
    const sidebarSettings = useSyncExternalStore(
        sidebarSettingsStore?.subscribe ?? SUBSCRIBE_NONE,
        sidebarSettingsStore?.get ?? sidebarSettingsNone,
        sidebarSettingsStore?.get ?? sidebarSettingsNone,
    );
    const subtasksHiddenOn =
        sidebarSettings.status === "ready" && sidebarSettings.subtasksHidden
            ? active?.id
            : undefined;
    const subtaskRows = (happyAgentId: string): SubtaskRows =>
        happyAgentId === subtasksHiddenOn ? "hidden" : subtaskUnreadShown ? "unread" : "shown";
    // The new sidebar: the addressed server's spaces, each with its own pins
    // and recents, kept with the reader's account. A server without it keeps
    // the old one, which reads none of this.
    const sidebarLayoutStore: HappyAgentSidebarLayoutStore =
        active?.session?.sidebarLayout?.() ?? happyAgentSidebarLayoutStoreNone;
    const sidebarLayout = useSyncExternalStore(
        sidebarLayoutStore.subscribe,
        sidebarLayoutStore.get,
        sidebarLayoutStore.get,
    );
    const spaceSurface: SpacesProps | undefined =
        spaces && active?.session && props.onSpaceOpen
            ? {
                  spaces,
                  time: artifactTime,
                  preview: false,
                  team: active.session.team?.() ?? { members: [] },
                  online: active.status === "connected",
                  onSpaceOpen: (id, preview) => {
                      // A Space opened anywhere joins the top of this space's
                      // recents, unless it already stands in it, and a share
                      // of it is no longer new.
                      if (sidebarLayoutShown) sidebarLayoutStore.itemOpened(`space:${id}`);
                      sidebarLayoutStore.itemSeen(`space:${id}`);
                      props.onSpaceOpen?.(active.id, id, preview);
                  },
                  ...(active.session.shares?.() ? { shares: active.session.shares() } : {}),
                  ...(active.session.viewers ? { viewers: active.session.viewers } : {}),
                  onCatalogOpen: () => props.onSpacesOpen?.(active.id),
                  onLibraryOpen: () => props.onArtifactsOpen?.(),
                  onAsk: (request) => active.session?.workspace.chiefOfStaffDraftAppend(request),
                  chiefOfStaffName: active.chiefOfStaffName,
              }
            : undefined;
    const spaceOpen = spaceSurface?.onSpaceOpen;
    // Whether the addressed Happy Agent keeps artifacts at all. The catalog is
    // read whether or not it is on screen, because the panel beside every chat
    // exists only once the machine has answered that it does; one too old to
    // know about them answers 404 and is offered no panel. The sidebar's row
    // stays either way, and its page says when there is nothing to show.
    const artifactCatalog: HappyAgentArtifactCatalogStore =
        active?.session?.artifacts?.catalog() ?? happyAgentArtifactCatalogStoreNoop;
    const artifactsAvailable = useSyncExternalStore(
        artifactCatalog.subscribe,
        () => artifactCatalog.get().availability === "available",
        () => artifactCatalog.get().availability === "available",
    );
    // The addressed Happy Agent's Surfaces: the sidebar's own list of them and
    // the dialogs that browse and make them read this one catalog, whatever is
    // on screen. One too old to keep Surfaces answers 404 and is offered none.
    const surfaceCatalogStore: HappyAgentSurfaceCatalogStore =
        active?.session?.surfaces?.catalog() ?? happyAgentSurfaceCatalogStoreNoop;
    const surfaceCatalog = useSyncExternalStore(
        surfaceCatalogStore.subscribe,
        surfaceCatalogStore.get,
        surfaceCatalogStore.get,
    );
    const messagingStore = active?.session?.messaging?.() ?? happyMessagingStoreNoop;
    const messaging = useSyncExternalStore(
        messagingStore.subscribe,
        messagingStore.get,
        messagingStore.get,
    );
    // Icons people give their tasks, Happy Spaces and channels, on a server
    // that keeps them; the refused change is said under the sidebar.
    const entityAvatars = active?.session?.entityAvatars?.();
    const entityAvatarsSnapshot = useSyncExternalStore(
        entityAvatars?.subscribe ?? SUBSCRIBE_NONE,
        entityAvatars?.get ?? entityAvatarsNone,
        entityAvatars?.get ?? entityAvatarsNone,
    );
    /** Picks a picture for what the target names and sends it, or takes its icon away. */
    const entityIconChange = (
        store: import("happy-desktop-state").HappyAgentEntityAvatarsStore,
        target: import("happy-desktop-state").HappyAgentEntityAvatarTarget,
        change: "change" | "remove",
    ): void => {
        if (change === "remove") store.avatarRemove(target);
        else filePick(PICTURE_PICKER_ACCEPT, (file) => store.avatarChoose(target, file));
    };
    const messagingIconChange = (
        channelId: HappyMessagingChannelId,
        change: "change" | "remove",
    ): void => {
        const entry = messagingEntries.find((candidate) => candidate.channel.id === channelId);
        if (!entityAvatars || entry?.channel.kind !== "channel") return;
        entityIconChange(
            entityAvatars,
            { kind: "channel", channelId, name: `#${entry.channel.name ?? ""}` },
            change,
        );
    };
    // Voice calls in the server's channels and direct messages, where it has
    // them and its `voice_calls` flag is on (`messaging.voiceCalls`). Turned
    // off mid-call, the store stays until that call ends, while
    // `callsHistory` gives none: no button, banner, calls in the transcript or
    // player, and nothing rings.
    // A call's controls are in the sidebar's footer, so a window without one
    // has no calls: they are made and answered in the main window.
    const callsStore = props.chatWindow
        ? undefined
        : messagingStore.calls(callMediaOpenCreate(props.callMicrophone));
    // Hidden ones included: an open channel keeps its name and menu once hidden.
    const messagingEntries = [...messaging.channels, ...messaging.dms, ...messaging.hidden];
    const messagingEntryOf = (rowId: string) =>
        messagingEntries.find(({ channel }) => messagingRowId(channel.id) === rowId);
    /* A channel's settings open over the channel itself, so asking for them
       from another row's menu shows that channel first. Its store keeps the
       request until the channel has been read. */
    const messagingSettingsOpen = (
        id: HappyMessagingChannelId,
        view: HappyMessagingSettingsView,
    ) => {
        active?.session?.messagingChannel?.(id)?.settingsOpen(view);
        if (active && props.messagingChannelId !== id)
            props.onMessagingChannelOpen?.(active.id, id);
    };
    const messagingChannelOpen = (id: HappyMessagingChannelId) => {
        if (active) props.onMessagingChannelOpen?.(active.id, id);
    };
    // A Surface a message names opens as its sidebar row does.
    const referenceSurfaces: MessageReferenceSurfaces | undefined = active
        ? {
              names: messageReferenceSurfaceNames(surfaceCatalog),
              open: (surfaceId) => props.onSurfaceOpen?.(active.id, surfaceId),
          }
        : undefined;
    // A handbook page a message links to opens in the handbook. Its list is
    // what names those links: the server's team pages and the reader's own.
    const handbookStore = active?.session?.handbook?.();
    const handbookSnapshot = useSyncExternalStore(
        handbookStore?.subscribe ?? setupSubscribeNone,
        () => handbookStore?.get(),
        () => handbookStore?.get(),
    );
    const referenceHandbook: MessageHandbookPages | undefined =
        active && handbookSnapshot
            ? messageReferenceHandbookPages(handbookSnapshot, (itemId) => handbookOpen(itemId))
            : undefined;
    /** Open a Surface's target just as a link to it would. */
    const surfaceTargetOpen = (surface: HappyAgentSurface): void => {
        const target = surface.target;
        if (!active || target?.state !== "available") return;
        if (target.kind === "artifact") artifactOpen?.(active.id, target.id);
        else if (target.kind === "task") taskOpen(target.id);
        else {
            const bot = active.bots.find((entry) => entry.id === target.id);
            if (bot) props.onChatSelect(active.id, bot.workspaceId, bot.conversation.id);
        }
    };
    const desktop = props.platform === "desktop";
    // Happy's own update wins the row. Restarting the app is the larger event of
    // the two, and it carries the agent with it, so the agent states its case
    // once there is nothing bigger waiting.
    const applicationUpdate = props.update?.status === "downloaded" ? props.update : undefined;
    const agentUpdate = applicationUpdate ? undefined : agentUpdateOffer(daemon);
    const releaseNotesStore = props.agentReleaseNotes ?? agentReleaseNotesStoreNoop;
    const releaseNotes = useSyncExternalStore(
        releaseNotesStore.subscribe,
        releaseNotesStore.get,
        releaseNotesStore.get,
    );
    const updateStore = props.agentUpdate ?? agentUpdateStoreNoop;
    const updateProgress = useSyncExternalStore(
        updateStore.subscribe,
        updateStore.get,
        updateStore.get,
    );
    const updateHost = hostHappyAgent(directory);
    /** A call started from this surface's phone is hosted by its agent. */
    const callHost = updateHost;
    const outageStore = props.agentOutage ?? agentOutageStoreNoop;
    const outage = useSyncExternalStore(outageStore.subscribe, outageStore.get, outageStore.get);
    const restart = outage?.restart;
    // This component stays mounted when the outage clears, so an open card
    // can report Connected until the person dismisses it.
    const mutationFailure = sidebarMutationFailure(directory, props.happyAgents);
    const announcementStore = props.sidebarAnnouncement ?? sidebarAnnouncementStoreNoop;
    const announcement = useSyncExternalStore(
        announcementStore.subscribe,
        announcementStore.get,
        announcementStore.get,
    );
    const sidebarOutage = (
        <SidebarConnectionAction
            location={t().app.view.agentOn({
                name: updateHost?.label ?? t().app.thisComputer.here,
            })}
            outage={
                outage
                    ? {
                          status: restart?.kind ?? "reconnecting",
                          explanation:
                              restart?.kind === "failed"
                                  ? restart.message
                                  : restart?.kind === "draining"
                                    ? t().app.view.draining
                                    : restart?.kind === "restarting"
                                      ? t().app.view.agentRestarting
                                      : t().app.view.reachingYourAgent,
                          ...(restart?.kind === "draining" && restart.killable
                              ? {
                                    action: {
                                        label: t().app.view.restartNow,
                                        onSelect: outageStore.restartNow,
                                    },
                                }
                              : outage.restartable &&
                                  (restart === undefined || restart.kind === "failed")
                                ? {
                                      action: {
                                          label: t().app.view.restart,
                                          onSelect: outageStore.restart,
                                      },
                                  }
                                : {}),
                      }
                    : undefined
            }
        />
    );
    const remoteConnection =
        active && active.id !== updateHost?.id ? (
            <SidebarConnectionAction
                key={active.id}
                location={t().app.view.agentOn({ name: active.label })}
                outage={
                    activeAvailability?.online === false
                        ? happyAgentConnectionOutage(active)
                        : undefined
                }
            />
        ) : undefined;
    // Local machines share the host's tier preferences; Cloud files stay ungrouped.
    const changeTiersStore = active?.happyCloud
        ? undefined
        : updateHost?.session?.workspace.changeTiers;
    // An update under way owns the slot: the window keeps working beside it,
    // and the offer comes back only once it has finished and been cleared.
    const sidebarUpdate = updateProgress ? (
        <AgentUpdateSidebar
            catalog={updateHost ?? { bots: [], projects: [] }}
            onConversationOpen={(groupId, sessionId) => {
                if (updateHost) props.onChatSelect(updateHost.id, groupId, sessionId);
            }}
            snapshot={updateProgress}
            store={updateStore}
        />
    ) : applicationUpdate ? (
        <SidebarUpdateAction
            action={applicationUpdate.action}
            detail={applicationUpdate.detail}
            onAction={props.onUpdateApply}
            status={applicationUpdate.status}
            subject="application"
            version={applicationUpdate.version}
        />
    ) : agentUpdate ? (
        <SidebarUpdateAction
            action="install"
            {...(releaseNotes?.to === agentUpdate.version ? { notes: releaseNotes } : {})}
            onAction={daemonStore.daemonInstall}
            status={agentUpdate.status}
            subject="happyAgent"
            version={agentUpdate.version}
        />
    ) : undefined;
    // The pinned rows as the window offers them. What the reader has made of
    // that order is applied below, so this list only ever states which rows this
    // window has and what each one is.
    // The inbox belongs to the addressed machine, so it appears only while that
    // machine is reachable: a queue of questions is meaningless from a Happy Agent that
    // cannot say what it is waiting on.
    const pinnedOffered: SidebarItem[] =
        experimental.inbox && active?.session?.inbox
            ? [
                  {
                      badge: inboxPending,
                      icon: "bell",
                      id: INBOX_ITEM,
                      kind: "action",
                      label: t().app.view.inbox,
                  },
              ]
            : [];
    const pinned = pinnedArrange(pinnedOffered, navigationOrder.order);
    // New Tab sits under Search (over the recents in the new sidebar). It stays through an outage, where it
    // leads to settings as the headings do, so the rows below never move.
    const sidebarTaskCreateHappyAgent =
        active?.session?.workspace &&
        props.onTaskCreateOpen &&
        happyAgentTaskCreateSupported(active)
            ? active
            : undefined;
    // A bug is reported in a task of its own, with a draft of its own: the
    // template becomes its unsent first message, naming what was on screen by
    // its `happy://` link so the agent can read it, and the caret waits at the
    // end of it. The ordinary new-task draft is not touched. On a server that
    // makes draft tasks, the report is a draft task, opened at once.
    const bugReportWorkspace = active?.session?.workspace;
    const bugReportTaskTarget =
        active &&
        bugReportWorkspace &&
        props.onBugReportCreateOpen &&
        happyAgentTaskCreateSupported(active)
            ? active
            : undefined;
    /* The sidebar's Report bug, and a message that failed to display, open the
       same report; the message adds what names it. */
    const bugReportOpen = (invalidMessage?: BugReportInvalidMessage): void => {
        if (!bugReportWorkspace || !bugReportTaskTarget) return;
        const bugReportStartedFrom = bugReportPlaceLink({
            ...(props.chatId === undefined ? {} : { chatId: props.chatId }),
            ...(props.surfaceId === undefined ? {} : { surfaceId: props.surfaceId }),
            ...(props.artifactId === undefined ? {} : { artifactId: props.artifactId }),
        });
        const draft = bugReportDraft({
            ...props.bugReportHost,
            agent: {
                label: bugReportTaskTarget.label,
                ...(bugReportTaskTarget.version ? { version: bugReportTaskTarget.version } : {}),
            },
            ...(bugReportStartedFrom === undefined ? {} : { startedFrom: bugReportStartedFrom }),
            ...(invalidMessage === undefined ? {} : { invalidMessage }),
        });
        if (bugReportWorkspace.get().taskDraftsSupported === true) {
            bugReportWorkspace.taskDraftOpen(draft);
            composerTypingFocusAtEnd(draft);
            return;
        }
        bugReportWorkspace.bugReportCreateOpen();
        // A bug report already being written is come back to as it was;
        // only a fresh one is given the template.
        const written = bugReportWorkspace.get().taskCreate?.composer.get().text ?? "";
        if (written.trim() === "") bugReportWorkspace.taskCreateMessageUpdate(draft);
        props.onBugReportCreateOpen?.(bugReportTaskTarget.id);
        const focused = bugReportWorkspace.get().taskCreate?.composer.get().text;
        composerTypingFocusAtEnd(focused ?? draft);
    };
    const invalidMessageReport =
        bugReportTaskTarget === undefined
            ? undefined
            : (sessionId: string, messageId: string, errors: readonly string[]) =>
                  bugReportOpen({
                      server: bugReportTaskTarget.label,
                      sessionId,
                      messageId,
                      errors,
                  });
    const sidebarFooter = (
        <SidebarFooter
            bugReport={
                <SidebarBugReport
                    discordUrl={BUG_REPORT_DISCORD_URL}
                    onLinkOpen={props.onExternalLinkOpen ?? openExternalLink}
                    onReport={async () => bugReportOpen()}
                    {...(bugReportTaskTarget
                        ? {}
                        : { reportUnavailable: t().app.view.reportUnavailable })}
                    xPostUrl={BUG_REPORT_X_URL}
                />
            }
            call={
                callsStore || (props.gptLive && gptLiveCallHeld) ? (
                    <>
                        {callsStore ? (
                            <AppHappyCallStatus
                                messaging={messaging}
                                onChannelOpen={messagingChannelOpen}
                                {...(props.callMicrophone?.settingsOpen
                                    ? {
                                          onMicrophoneSettingsOpen:
                                              props.callMicrophone.settingsOpen,
                                      }
                                    : {})}
                                store={callsStore}
                            />
                        ) : null}
                        {props.gptLive && gptLiveCallHeld ? (
                            <AppGptLiveCallBar
                                store={props.gptLive}
                                {...(props.experiments ? { experiments: props.experiments } : {})}
                            />
                        ) : null}
                    </>
                ) : undefined
            }
            voice={(() => {
                const phone =
                    props.gptLive && callHost ? (
                        <AppGptLivePhone
                            store={props.gptLive}
                            connectionId={callHost.id}
                            {...(props.experiments ? { experiments: props.experiments } : {})}
                        />
                    ) : undefined;
                // While the reader is in a voice call, the slot is its mute and hang-up.
                return callsStore ? (
                    <AppHappyCallVoice store={callsStore}>{phone}</AppHappyCallVoice>
                ) : (
                    phone
                );
            })()}
            actions={
                <>
                    {sidebarOutage}
                    {remoteConnection}
                    {sidebarUpdate}
                    <SidebarDownloadsAction
                        downloads={fileDownloads.downloads}
                        onCancel={fileDownloadsStore.downloadCancel}
                        onDismiss={fileDownloadsStore.downloadDismiss}
                        onFinishedClear={fileDownloadsStore.downloadsFinishedClear}
                        onRetry={fileDownloadsStore.downloadRetry}
                    />
                    {consoleWatch.enabled ? (
                        <SidebarConsoleAction
                            entries={consoleWatch.entries}
                            errorCount={consoleWatch.errorCount}
                            onClear={consoleWatchStore.entriesClear}
                            warningCount={consoleWatch.warningCount}
                        />
                    ) : null}
                    <SidebarErrorNotice
                        message={
                            mutationFailure?.message ??
                            (entityAvatarsSnapshot.failure
                                ? t().app.failures.icon({
                                      name: entityAvatarsSnapshot.failure.name,
                                      error: entityAvatarsSnapshot.failure.error.message,
                                  })
                                : undefined) ??
                            sidebarLayout.failure?.message
                        }
                        onDismiss={() =>
                            mutationFailure
                                ? mutationFailure.dismiss()
                                : entityAvatarsSnapshot.failure
                                  ? entityAvatars?.failureDismiss()
                                  : sidebarLayoutStore.failureDismiss()
                        }
                    />
                    {announcement && !mutationFailure ? (
                        <SidebarAnnouncement
                            body={announcement.body}
                            icon={<LiquidMetalMark size={40} />}
                            key={announcement.id}
                            onAction={() => announcementStore.announcementOpen(announcement.id)}
                            onDismiss={() => announcementStore.announcementDismiss(announcement.id)}
                            title={announcement.title}
                        />
                    ) : null}
                </>
            }
            devMenu={
                props.buildIdentity ? (
                    <DevBuildMenu
                        branch={props.buildIdentity.branch}
                        label={props.buildIdentity.label}
                        onBlueprintOpen={props.onBlueprintOpen}
                        onCopyPath={() =>
                            void navigator.clipboard
                                .writeText(props.buildIdentity!.path)
                                .catch(() => undefined)
                        }
                        performance={props.performance}
                        path={props.buildIdentity.path}
                    />
                ) : undefined
            }
            {...(statusBar.themeShown
                ? {
                      theme: {
                          appearance: appearance.appearance,
                          supportedModes: props.appearance.supportedModes,
                          themes: appearance.themes,
                          mode: appearance.mode,
                          onModeSelect: (mode: ThemeMode) =>
                              props.appearance.appearanceSelect(mode),
                      },
                  }
                : {})}
            {...(props.keepAwake && statusBar.keepAwakeShown
                ? {
                      keepAwake: {
                          active: keepAwake.active,
                          mode: keepAwake.mode,
                          onModeSelect: (mode: KeepAwakeMode) => props.keepAwake?.modeSelect(mode),
                      },
                  }
                : {})}
            onSettingsOpen={props.onSettingsOpen}
        />
    );
    // A tab's "Reveal in sidebar": its chat is selected, so its row is the one
    // marked active, the sidebar opens if it was put away, whatever is folded
    // over the row opens, and the row is scrolled to even when it was already
    // the active one.
    const sidebarReveal = (happyAgent: AppHappyAgentEntry, groupId: string, chatId: string) => {
        props.onChatSelect(happyAgent.id, groupId, chatId);
        const rowId = happyAgentItemId(
            happyAgent.id,
            activeRowId(happyAgent.bots, tasksShown(happyAgent), groupId, chatId),
        );
        // A folded Projects list draws none of its rows, so the rows are found
        // with it open and the heading opens with the rest.
        const collapsed = sidebarCollapse.collapsed;
        const projectsId = happyAgentSectionId(happyAgent.id);
        const sections = happyAgentSections(
            directory,
            titleShimmerEnabled,
            projectsVisibility,
            attention,
            subtaskRows,
            new Set([...collapsed].filter((id) => id !== projectsId)),
        );
        const projectsFolded =
            collapsed.has(projectsId) &&
            sections.some(
                (section) =>
                    section.id === projectsId && section.items.some((item) => item.id === rowId),
            );
        sidebarVisibilityStore.sidebarHiddenUpdate(false);
        sidebarCollapseStore.rowReveal(rowId, [
            ...rowFoldsOver(sections, collapsed, rowId),
            ...(projectsFolded ? [projectsId] : []),
        ]);
    };
    const sidebarLayoutTop = happyAgentTopSection(
        active?.id ?? props.happyAgentId,
        active,
        surfaceCatalog,
        inboxUnread ?? feedUnread,
        activitiesLive,
        pipelinesAvailable,
        automata,
        false,
        widgetsAvailable,
        sidebarPlaces,
    );
    const sidebarTeam = active?.session?.team?.();
    const sidebarLayoutEntries =
        sidebarLayoutStore !== happyAgentSidebarLayoutStoreNone && active
            ? sidebarLayoutEntriesShared(
                  sidebarLayoutEntriesOf(
                      active,
                      titleShimmerEnabled,
                      projectsVisibility,
                      attention,
                      subtaskRows(active.id),
                      sidebarLayoutTop,
                      messaging,
                      automata,
                      navigation,
                      [
                          ...sidebarLayout.space.widgets.flatMap((widget) => widget.items),
                          ...sidebarLayout.space.recents,
                      ],
                      sidebarLayout.shared,
                      widgetsSnapshot?.items ?? WIDGETS_NONE,
                  ),
                  sidebarLayout.shared,
                  (userId) =>
                      sidebarTeam?.members.find((member) => member.id === userId)?.name ??
                      t().app.who.someone,
              )
            : undefined;
    const sidebarLayoutShown = sidebarLayoutEntries
        ? sidebarLayoutView(sidebarLayout, sidebarLayoutEntries)
        : undefined;
    // Until a Happy Cloud server has said which sidebar it draws, and the new
    // one has read its layout, the sidebar holds its body empty: drawing the
    // old sidebar, or a default Home, first would only move under the reader
    // when the real one arrives.
    const sidebarHolding =
        active?.happyCloud === true &&
        (!active.session ||
            (active.session.sidebarLayoutOffered !== undefined &&
                active.session.sidebarLayoutOffered() === undefined) ||
            (sidebarLayoutStore !== happyAgentSidebarLayoutStoreNone &&
                sidebarLayout.status === "loading"));
    const sidebarLayoutKeyOf = (rowId: string): HappyAgentSidebarItemKey | undefined =>
        sidebarLayoutShown?.keyOfRow.get(rowId);
    const sidebarShares = active?.session?.shares?.();
    /**
     * Opens the Share dialog for an entry the reader may share: an automaton
     * that says so, or a Happy Space opened here that did. Undefined otherwise.
     */
    const sidebarShareOf = (key: HappyAgentSidebarItemKey): (() => void) | undefined => {
        if (!sidebarShares) return undefined;
        if (key.startsWith("automaton:")) {
            const automaton = automata.automata.find((entry) => `automaton:${entry.id}` === key);
            return automaton?.canShare
                ? () => sidebarShares.shareOpen(key as HappyAgentShareItem, automaton.name)
                : undefined;
        }
        if (key.startsWith("space:")) {
            const spaceId = key.slice("space:".length);
            return navigation.shareable.has(spaceId)
                ? () =>
                      sidebarShares.shareOpen(
                          key as HappyAgentShareItem,
                          navigation.titles.get(spaceId) || t().app.spaces.space,
                      )
                : undefined;
        }
        return undefined;
    };
    // In the new sidebar Search is a field at its top that filters the rows in
    // place; ⌘K focuses it while the sidebar is open, and the palette is one
    // Enter away for anything it cannot find. Entries taken out of the sidebar
    // are found too, and opening one brings it back.
    const sidebarSearchField =
        props.commandPalette && sidebarLayoutShown
            ? {
                  placeholder: t().common.action.search,
                  ...(sidebarVisibility.hidden ? {} : { shortcut: APP_SHORTCUTS.paletteOpen }),
                  shortcutCaps: APP_SHORTCUTS.paletteOpen.caps,
                  // The field always searches everywhere: it opens the palette.
                  onOpen: () => commandPaletteStore.paletteOpen(),
              }
            : undefined;
    // Search heads the old sidebar, and opens the same palette as ⌘K.
    const sidebarSearchRow =
        props.commandPalette && !sidebarSearchField
            ? {
                  label: t().common.action.search,
                  shortcut: APP_SHORTCUTS.paletteOpen,
                  onOpen: () => commandPaletteStore.paletteOpen(),
              }
            : undefined;
    /** The top-level rows the layout's own sections draw, which wear its ✕. */
    const sidebarLayoutTopRows = new Set(
        (sidebarLayoutShown?.sections ?? []).flatMap((section) =>
            section.items.flatMap((item) => ((item.depth ?? 0) === 0 ? [item.id] : [])),
        ),
    );
    /**
     * An entry was opened: it joins this space's recents unless it stands
     * somewhere, and one taken out of the sidebar comes back.
     */
    const sidebarLayoutOpened = (rowId: string): void => {
        const key = sidebarLayoutKeyOf(rowId);
        // What the server keeps in recents on its own is already there, unless hidden.
        if (
            key &&
            sidebarLayoutEntries &&
            (!sidebarLayoutEntries.listed.includes(key) || sidebarLayout.space.hidden.includes(key))
        )
            sidebarLayoutStore.itemOpened(key);
        // Opening what someone shared is seeing it.
        if (key) sidebarLayoutStore.itemSeen(key);
    };
    /**
     * Opens the handbook, or one page of it, from wherever it was asked for:
     * like a row's, the opening puts the Handbook tab in this space's recents.
     */
    const handbookOpen = (itemId?: string): void => {
        sidebarLayoutOpened(HANDBOOK_ITEM);
        props.onHandbookOpen?.(active?.id ?? props.happyAgentId, itemId);
    };
    const sidebarSectionsBase: SidebarSection[] =
        sidebarLayoutShown && active
            ? [
                  // A task or bot folds its subtasks here as it does anywhere else.
                  ...(props.sidebarCollapse
                      ? sectionsCollapsed(sidebarLayoutShown.sections, sidebarCollapse.collapsed)
                      : sidebarLayoutShown.sections),
                  // Projects stay their own section below, and other machines keep
                  // the sections they always had.
                  ...happyAgentSections(
                      directory,
                      titleShimmerEnabled,
                      projectsVisibility,
                      attention,
                      subtaskRows,
                      props.sidebarCollapse ? sidebarCollapse.collapsed : undefined,
                  ).filter((section) => {
                      const parsed = happyAgentSectionParse(section.id);
                      return parsed?.happyAgentId !== active.id || parsed.kind === "projects";
                  }),
              ]
            : [
                  happyAgentTopSection(
                      active?.id ?? props.happyAgentId,
                      active,
                      surfaceCatalog,
                      inboxUnread ?? feedUnread,
                      activitiesLive,
                      pipelinesAvailable,
                      automata,
                      props.automatonId !== undefined,
                      widgetsAvailable,
                      sidebarPlaces,
                  ),
                  ...messagingSections(messaging),
                  ...sectionsVoiceFocused(
                      happyAgentSections(
                          directory,
                          titleShimmerEnabled,
                          projectsVisibility,
                          attention,
                          subtaskRows,
                          props.sidebarCollapse
                              ? // A navigation into a folded-away Projects list
                                // shows it while voice points there.
                                voiceFocus?.reason === "navigation" &&
                                voiceFocusInProjects(voiceFocus, directory)
                                  ? new Set(
                                        [...sidebarCollapse.collapsed].filter(
                                            (id) =>
                                                id !==
                                                happyAgentSectionId(voiceFocus.target.connectionId),
                                        ),
                                    )
                                  : sidebarCollapse.collapsed
                              : undefined,
                          active ? { connectionId: active.id, navigation } : undefined,
                      ),
                      sidebarCollapse.collapsed,
                      voiceFocus,
                      directory,
                  ),
              ];
    const taskMentions = taskMentionsOf(conversationReads);
    const sidebarSectionsCounted =
        active && conversationReads.availability === "available"
            ? sidebarMentionsCount(sidebarSectionsBase, (rowId) =>
                  rowMentions(active, automata, conversationReads, taskMentions, rowId),
              )
            : sidebarSectionsBase;
    // GenUI Forms waiting in a chat label its row with the server's words for the first.
    const formRequests = active?.session?.formRequests?.(experimental.genuiFormsPreview);
    const formRequestsSnapshot = useSyncExternalStore(
        formRequests?.subscribe ?? formRequestsSubscribeNoop,
        formRequests?.get ?? formRequestsSnapshotNoop,
        formRequests?.get ?? formRequestsSnapshotNoop,
    );
    const sidebarSections =
        active && formRequestsSnapshot.summaries.size > 0
            ? sidebarFormsAttention(sidebarSectionsCounted, (rowId) =>
                  formRequestsSnapshot.summaries.get(rowFormsAgentId(active, automata, rowId)),
              )
            : sidebarSectionsCounted;
    /** The Happy Space a sidebar row stands for, by its id as the old or new sidebar draws it. */
    const spaceIdOfRow = (rowId: string): string | undefined => {
        const key = sidebarLayoutKeyOf(rowId) ?? rowId;
        return key.startsWith("space:") ? key.slice("space:".length) : undefined;
    };
    const rowMenuItemsOf = (item: SidebarItem): MenuItem[] => {
        const entry = messagingEntryOf(item.id);
        if (entry)
            return [
                ...(props.onChatWindowOpen
                    ? ([chatWindowOpenMenuItem(), { kind: "separator" }] satisfies MenuItem[])
                    : []),
                ...messagingMenuItems(
                    entry,
                    false,
                    entityAvatars !== undefined &&
                        (messaging.owner || entry.membership.role === "admin"),
                ),
            ];
        // A Happy Space is offered an icon of its own; the server refuses
        // whoever may not change it, and says why.
        const spaceId = spaceIdOfRow(item.id);
        if (spaceId !== undefined)
            return entityAvatars ? iconMenuItems(navigation.avatars.has(spaceId)) : [];
        const row = happyAgentItemParse(item.id);
        const happyAgent = happyAgentOf(row.happyAgentId);
        if (!happyAgent) return [];
        if (happyAgent.status !== "connected") {
            // Muting and hiding are this window's own record, so a
            // bot keeps offering them while its machine is away.
            const bot = happyAgent.bots.find((entry) => entry.workspaceId === row.id);
            return bot && props.attention
                ? botAttentionMenuItems(happyAgentBotAttention(attention, happyAgent.id, bot.id))
                : [];
        }
        return rowAgentLinkMenuItems(
            happyAgent,
            row.id,
            rowMenuItems(
                happyAgent.projects,
                happyAgent.bots,
                happyAgent.tasks ?? [],
                { ...item, id: row.id },
                happyAgentTaskCreateSupported(happyAgent),
                props.attention
                    ? (bot) => happyAgentBotAttention(attention, happyAgent.id, bot.id)
                    : undefined,
                happyAgent.happyCloud === true,
                happyAgent.session?.entityAvatars?.() !== undefined,
            ),
            props.onChatWindowOpen !== undefined,
        );
    };
    const rowMenuSelect = (item: SidebarItem, actionId: string): void => {
        const spaceId = spaceIdOfRow(item.id);
        if (
            spaceId !== undefined &&
            entityAvatars &&
            (actionId === ROW_MENU_ICON_CHANGE || actionId === ROW_MENU_ICON_REMOVE)
        )
            return entityIconChange(
                entityAvatars,
                {
                    kind: "space",
                    spaceId,
                    name: navigation.titles.get(spaceId) || t().app.spaces.space,
                },
                actionId === ROW_MENU_ICON_CHANGE ? "change" : "remove",
            );
        const entry = messagingEntryOf(item.id);
        if (entry && active && actionId === MENU_CHAT_WINDOW_OPEN)
            return props.onChatWindowOpen?.({
                kind: "messagingChannel",
                happyAgentId: active.id,
                channelId: entry.channel.id,
            });
        if (entry)
            return messagingMenuSelect(
                messagingStore,
                entry.channel.id,
                actionId,
                messagingSettingsOpen,
                messagingIconChange,
            );
        const row = happyAgentItemParse(item.id);
        const happyAgent = happyAgentOf(row.happyAgentId);
        if (!happyAgent) return;
        const attentionBot = happyAgent.bots.find((candidate) => candidate.workspaceId === row.id);
        if (attentionBot && actionId === ROW_MENU_MUTE) {
            attentionStore.botMutedUpdate(
                happyAgent.id,
                attentionBot.id,
                happyAgentBotAttention(attention, happyAgent.id, attentionBot.id) !== "muted",
            );
            return;
        }
        // The open conversation stays open: a hidden bot only leaves
        // the list, so hiding the one being read moves nobody.
        if (attentionBot && actionId === ROW_MENU_HIDE) {
            attentionStore.botHiddenUpdate(happyAgent.id, attentionBot.id, true);
            return;
        }
        if (happyAgent.status !== "connected") return;
        if (actionId === MENU_CHAT_WINDOW_OPEN) {
            const place = rowDestination(happyAgent, row.id);
            if (place?.chatId !== undefined)
                props.onChatWindowOpen?.({
                    kind: "chat",
                    happyAgentId: happyAgent.id,
                    groupId: place.groupId,
                    chatId: place.chatId,
                });
            return;
        }
        if (actionId === MENU_AGENT_LINK_COPY) {
            const tasks = happyAgent.tasks ?? [];
            const agentId = rowAgentId(happyAgent.bots, tasks, row.id);
            const link =
                agentId === undefined
                    ? undefined
                    : agentLink(
                          happyAgent,
                          agentId,
                          agentNounOf(happyAgent.bots, tasks, agentId, false),
                      );
            if (link !== undefined) void navigator.clipboard?.writeText(link);
            return;
        }
        const workspace = happyAgent.session?.workspace;
        if (!workspace) return;
        const subtask = happyAgentBotSubtasks([
            ...happyAgent.bots,
            ...(happyAgent.tasks ?? []),
        ]).find((task) => task.conversation.id === row.id);
        if (subtask) {
            // No navigation, for the reason the archive below gives.
            if (actionId === ROW_MENU_ARCHIVE)
                void workspace
                    .subtaskArchive(subtask.conversation.id as HappyAgentSessionId)
                    .catch(() => undefined);
            return;
        }
        const task = happyAgent.tasks?.find((entry) => entry.workspaceId === row.id);
        if (task) {
            // No navigation here either way: the row goes at once, and
            // the workspace reports that so the reader leaves with it.
            if (actionId === ROW_MENU_LEAVE)
                void workspace.taskLeave(task.id).catch(() => undefined);
            if (actionId === ROW_MENU_ARCHIVE && task.canArchive)
                void workspace.taskArchive(task.id).catch(() => undefined);
            const icons = happyAgent.session?.entityAvatars?.();
            if (icons && (actionId === ROW_MENU_ICON_CHANGE || actionId === ROW_MENU_ICON_REMOVE))
                entityIconChange(
                    icons,
                    { kind: "task", taskId: task.id, name: task.name },
                    actionId === ROW_MENU_ICON_CHANGE ? "change" : "remove",
                );
            return;
        }
        const bot = happyAgent.bots.find((candidate) => candidate.workspaceId === row.id);
        if (bot) {
            if (actionId === ROW_MENU_ARCHIVE)
                void workspace.botArchive(bot.id).catch(() => undefined);
            if (actionId === ROW_MENU_BOT_SETTINGS) workspace.botSettingsOpen(bot.id);
            if (actionId === ROW_MENU_BOT_PICTURE_CHANGE)
                filePick(PICTURE_PICKER_ACCEPT, (file) => {
                    void workspace.botPictureChoose(bot.id, file);
                });
            if (actionId === ROW_MENU_BOT_PICTURE_REMOVE) workspace.botAvatarRemove(bot.id);
            if (actionId === ROW_MENU_BOT_PICTURE_ASK || actionId === ROW_MENU_BOT_RENAME_ASK) {
                const rename = actionId === ROW_MENU_BOT_RENAME_ASK;
                void workspace
                    .chiefOfStaffDraftAppend(
                        bot.systemKey === "chief_of_staff"
                            ? { kind: rename ? "chiefOfStaffRename" : "chiefOfStaffPictureChange" }
                            : {
                                  kind: rename ? "botRename" : "botPictureChange",
                                  agentId: bot.conversation.id,
                                  name: bot.name,
                              },
                    )
                    .catch(() => undefined);
            }
            return;
        }
        const owner = rowOwnerFind(happyAgent.projects, row.id);
        if (!owner) return;
        if (actionId === ROW_MENU_SESSION_CREATE) {
            // Checked again on the click, as "+" checks it: the
            // checkout or the connection may have changed since the
            // menu opened.
            if (rowSessionCreateRefused(owner) || !happyAgentEntryAvailability(happyAgent)?.online)
                return;
            const group = openGroupFind(happyAgent.projects, [], [], [], row.id);
            if (group?.create)
                void workspace
                    .conversationCreate(group.id, group.create, "workspace")
                    .catch(() => undefined);
            return;
        }
        if (actionId === ROW_MENU_SETTINGS) {
            workspace.renameOpen(owner.project.id, undefined);
            return;
        }
        if (actionId !== ROW_MENU_ARCHIVE) return;
        // Deliberately no navigation here. A worktree's row goes at
        // once and the workspace reports its closing, so the reader
        // leaves with it; a project stays until the host's catalog no
        // longer holds it, which is reported the same way as an
        // archive performed from another window or machine.
        void (
            owner.worktreeId
                ? workspace.worktreeArchive(owner.project.id, owner.worktreeId)
                : workspace.projectArchive(owner.project.id)
        ).catch(() => undefined);
    };
    // The row standing for what is on screen, which the sidebar marks open.
    const sidebarActiveRowId =
        props.messagingChannelId !== undefined
            ? messagingRowId(props.messagingChannelId)
            : experimental.inbox && props.inboxOpen
              ? INBOX_ITEM
              : props.handbookOpen && sidebarPlaces.handbook
                ? HANDBOOK_ITEM
                : props.memoryOpen && sidebarPlaces.memory
                  ? MEMORY_ITEM
                  : props.filesOpen && sidebarPlaces.files
                    ? FILES_ITEM
                    : props.widgetsOpen && widgetsAvailable
                      ? props.widgetId !== undefined
                          ? `widget:${props.widgetId}`
                          : WIDGETS_ITEM
                      : props.automatonId !== undefined
                        ? automatonRowId(props.automatonId)
                        : props.automationsOpen
                          ? AUTOMATA_ITEM
                          : props.spacesOpen && spaces
                            ? props.spaceId
                                ? spaceRowId(props.spaceId)
                                : ARTIFACTS_ITEM
                            : props.artifactsOpen
                              ? ARTIFACTS_ITEM
                              : props.pipelinesOpen && pipelinesAvailable
                                ? PIPELINES_ITEM
                                : props.feedOpen
                                  ? FEED_ITEM
                                  : props.surfaceId === undefined && props.groupId
                                    ? happyAgentItemId(
                                          props.happyAgentId,
                                          activeRowId(
                                              active?.bots ?? [],
                                              active === undefined ? [] : tasksShown(active),
                                              props.groupId,
                                              props.chatId,
                                          ),
                                      )
                                    : "";
    // An entry taken out of the sidebar closes on screen too, the way closing
    // a tab does: nothing is left to say where it stands. A task or bot goes
    // with every subtask under it, so a reader in one of those leaves as well.
    const sidebarRemovedClose = (rowId: string): void => {
        if (!active || props.happyAgentId !== active.id) return;
        const row = happyAgentItemParse(rowId);
        const root =
            row.happyAgentId === active.id
                ? [...active.bots, ...tasksShown(active)].find(
                      (entry) => entry.workspaceId === row.id,
                  )
                : undefined;
        if (root) {
            const groupId = props.groupId;
            if (props.surfaceId !== undefined || groupId === undefined) return;
            const groupIds = [
                root.workspaceId,
                ...happyAgentBotSubtasks([root]).map((task) => task.workspaceId),
            ];
            if (!groupIds.some((id) => id === groupId)) return;
            for (const closedId of groupIds) props.onGroupClose?.(active.id, closedId);
            return;
        }
        const key = sidebarLayoutKeyOf(rowId);
        if (
            sidebarActiveRowId !== "" &&
            (rowId === sidebarActiveRowId ||
                (key !== undefined && sidebarLayoutKeyOf(sidebarActiveRowId) === key))
        )
            props.onPlaceClose?.();
    };
    const rowSelect = (id: string): void => {
        const entry = messagingEntryOf(id);
        if (entry) {
            messagingChannelOpen(entry.channel.id);
            // A mention of the reader opens the channel at it.
            const mention = entry.read.firstMentionId;
            if (mention !== undefined && active?.session?.messageWindowSupported?.())
                void active.session
                    .messagingChannel?.(entry.channel.id)
                    ?.messageReveal(mention)
                    .catch(() => undefined);
            return;
        }
        if (id === INBOX_ITEM) {
            props.onInboxOpen?.();
            return;
        }
        const opened = navigation.opened.find((item) => spaceRowId(item.spaceId) === id);
        if (opened && spaceSurface) {
            spaceSurface.onSpaceOpen(opened.spaceId, opened.preview);
            return;
        }
        // A Happy Space the new sidebar keeps but this window has not opened.
        if (id.startsWith("space:") && spaceSurface && sidebarLayoutKeyOf(id)) {
            spaceSurface.onSpaceOpen(id.slice("space:".length), false);
            return;
        }
        if (id === ARTIFACTS_ITEM) {
            props.onArtifactsOpen?.();
            return;
        }
        if (id === FEED_ITEM) {
            props.onFeedOpen?.();
            return;
        }
        if (id === PIPELINES_ITEM) {
            props.onPipelinesOpen?.(active?.id ?? props.happyAgentId);
            return;
        }
        if (id === WIDGETS_ITEM) {
            props.onWidgetsOpen?.(active?.id ?? props.happyAgentId);
            return;
        }
        if (id === HANDBOOK_ITEM) {
            props.onHandbookOpen?.(active?.id ?? props.happyAgentId);
            return;
        }
        if (id === MEMORY_ITEM) {
            props.onMemoryOpen?.(active?.id ?? props.happyAgentId);
            return;
        }
        if (id === FILES_ITEM) {
            props.onFilesOpen?.(active?.id ?? props.happyAgentId);
            return;
        }
        // A widget's card opens it on the Widgets page.
        if (id.startsWith("widget:")) {
            props.onWidgetsOpen?.(active?.id ?? props.happyAgentId, id.slice("widget:".length));
            return;
        }
        // Automations opens its own page, every automation on the server.
        if (id === AUTOMATA_ITEM) {
            props.onAutomationsOpen?.(active?.id ?? props.happyAgentId);
            return;
        }
        const automatonId = automatonRowParse(id);
        if (automatonId !== undefined) {
            props.onAutomatonOpen?.(active?.id ?? props.happyAgentId, automatonId);
            return;
        }
        const row = happyAgentItemParse(id);
        const happyAgent = happyAgentOf(row.happyAgentId);
        if (!happyAgent) return;
        // A row holding a mention of the reader opens at the oldest one.
        const mention =
            happyAgent.id === active?.id
                ? rowMentionTarget(happyAgent, row.id, conversationReads)
                : undefined;
        if (mention) {
            props.onChatSelect(happyAgent.id, mention.groupId, mention.chatId);
            void happyAgent.session?.workspace
                .messageReveal(mention.chatId as HappyAgentSessionId, mention.messageId)
                .catch(() => undefined);
            return;
        }
        const destination = rowDestination(happyAgent, row.id);
        workspaceChangesShowOnOpen(
            happyAgent.session?.workspace,
            happyAgent.projects
                .flatMap((project) => [project, ...project.worktrees])
                .find((group) => group.id === row.id),
        );
        if (destination) props.onChatSelect(happyAgent.id, destination.groupId, destination.chatId);
    };
    // The strip of spaces, and swiping between them, are put away for now
    // (Steve, 2026-12-19): the sidebar shows the current space alone.
    const SIDEBAR_SPACES_SHOWN = false as boolean;
    const sidebar = (
        <Sidebar
            actions={sidebarHolding ? [] : pinned}
            {...(sidebarLayoutShown && !sidebarHolding
                ? {
                      itemDragAcrossSections: true,
                  }
                : {})}
            {...(sidebarLayoutShown && !sidebarHolding && SIDEBAR_SPACES_SHOWN
                ? {
                      onSpaceSwipe: sidebarLayoutStore.spaceStep,
                      spaceBar: (
                          <SidebarSpaceBar
                              activeId={sidebarLayout.space.id}
                              createItems={[
                                  {
                                      kind: "item",
                                      id: "space",
                                      label: t().app.view.newSpace,
                                      icon: "plus",
                                  },
                                  ...(active?.session &&
                                  (active.happyCloud || happyAgentBotCreateOffered(active))
                                      ? [
                                            { kind: "separator" } as const,
                                            {
                                                kind: "item",
                                                id: "bot",
                                                label: t().app.view.newBot,
                                                icon: "plus",
                                            } as const,
                                        ]
                                      : []),
                                  ...(messaging.status === "ready"
                                      ? [
                                            ...(messaging.channelCreate
                                                ? [
                                                      {
                                                          kind: "item",
                                                          id: "channel",
                                                          label: t().app.messaging.newChannel,
                                                          icon: "hash",
                                                      } as const,
                                                  ]
                                                : []),
                                            {
                                                kind: "item",
                                                id: "dm",
                                                label: t().app.messaging.newDirectMessage,
                                                icon: "plus",
                                            } as const,
                                        ]
                                      : []),
                              ]}
                              onActivate={sidebarLayoutStore.spaceActivate}
                              onCreateSelect={(id) => {
                                  if (id === "space") sidebarLayoutStore.spaceCreate();
                                  else if (id === "channel") messagingStore.channelCreateOpen();
                                  else if (id === "dm") messagingStore.dmCreateOpen();
                                  else if (id === "bot" && active) {
                                      const workspace = active.session?.workspace;
                                      if (active.status !== "connected" || !workspace)
                                          props.onSettingsOpen();
                                      else if (active.happyCloud)
                                          void workspace
                                              .chiefOfStaffDraftAppend({ kind: "botCreate" })
                                              .catch(() => undefined);
                                      else props.onBotCreateOpen?.(active.id);
                                  }
                              }}
                              onRename={sidebarLayoutStore.spaceRename}
                              onSpaceMenuSelect={(id) => {
                                  if (id === SPACE_MENU_LIST_ADD)
                                      sidebarLayoutStore.widgetCreate("list");
                                  else if (id === SPACE_MENU_ICONS_ADD)
                                      sidebarLayoutStore.widgetCreate("icons");
                                  else if (id === SPACE_MENU_AVATARS_ADD)
                                      sidebarLayoutStore.widgetCreate("avatars");
                                  else if (id === SPACE_MENU_REMOVE)
                                      sidebarLayoutStore.spaceRemove(sidebarLayout.space.id);
                              }}
                              spaceMenuItems={sidebarLayoutSpaceMenuItems(sidebarLayout)}
                              spaces={sidebarLayout.spaces}
                          />
                      ),
                  }
                : {})}
            {...(sidebarCollapse.reveal
                ? {
                      revealRequest: {
                          itemId: sidebarCollapse.reveal.rowId,
                          serial: sidebarCollapse.reveal.serial,
                      },
                  }
                : {})}
            {...(sidebarSearchRow && !sidebarHolding ? { searchRow: sidebarSearchRow } : {})}
            {...(sidebarSearchField && !sidebarHolding ? { searchField: sidebarSearchField } : {})}
            // New Tab stands over the recents it makes, under a hairline.
            {...(sidebarLayoutShown
                ? {
                      composeBeforeSectionId: SIDEBAR_LAYOUT_RECENTS_SECTION,
                      rowSize: "roomy" as const,
                  }
                : {})}
            {...(sidebarTaskCreateHappyAgent && !sidebarHolding
                ? {
                      composeActive: props.taskCreateOpen === true,
                      composeLabel: t().app.newTabFlow.title,
                      composeShortcut: APP_SHORTCUTS.taskCreate,
                      onCompose: () => {
                          if (sidebarTaskCreateHappyAgent.status !== "connected")
                              props.onSettingsOpen();
                          else props.onTaskCreateOpen?.(sidebarTaskCreateHappyAgent.id);
                      },
                  }
                : {})}
            numberShortcuts
            numberShortcutTargets={projectShortcutTargets(
                directory,
                active?.id,
                addressedProject?.id,
            )}
            activeItemId={sidebarLayoutActiveOf(sidebarLayoutShown, sidebarActiveRowId)}
            // The integrated band holds the toggle and search in this lane, so
            // the product mark stands down.
            brand={false}
            footer={sidebarFooter}
            headerAccessory={
                // Reachability is the footer's line, not this heading's. What
                // stays here is what only this list can
                // say: that the Happy Agent is up and still did not hand over its
                // sessions.
                active?.status === "connected" && active.projectsStatus === "error" ? (
                    <Banner
                        action={{
                            label: t().common.action.retry,
                            onClick: () => active.session?.workspace.conversationListRetry(),
                        }}
                        tone="danger"
                        title={t().app.view.sessionsUnavailable}
                    >
                        {t().app.view.noProjectsReturned({ name: active.label })}
                    </Banner>
                ) : active?.status === "connected" && active.projectsStatus === "loading" ? (
                    // Also only while the Happy Agent is up. Losing it resets the list to
                    // loading, and "Loading sessions…" under a footer saying the
                    // machine is unreachable is a promise nothing is keeping.
                    <Banner tone="neutral">{t().app.view.loadingSessions}</Banner>
                ) : undefined
            }
            itemCard={(item) => {
                const widget = widgetsSnapshot?.items.get(item.id.slice("widget:".length) as never);
                return widget ? (
                    <HappyAgentWidgetCard
                        actions={widgetActions}
                        images={widget.images}
                        name={widget.name}
                        placement="sidebar"
                        render={widget.render}
                    />
                ) : null;
            }}
            itemMenuItems={(item) => {
                // In the new sidebar a row's menu leads with where it stands.
                const layoutKey = sidebarLayoutKeyOf(item.id);
                const layoutItems: MenuItem[] =
                    layoutKey && sidebarLayoutEntries && (item.depth ?? 0) === 0
                        ? sidebarLayoutMenuItems(
                              sidebarLayout,
                              sidebarLayoutEntries,
                              layoutKey,
                              sidebarShareOf(layoutKey) !== undefined,
                          )
                        : [];
                // A widget its creator or an owner may delete offers that last, apart.
                const widget =
                    layoutKey?.startsWith("widget:") === true
                        ? widgetsSnapshot?.items.get(layoutKey.slice("widget:".length) as never)
                        : undefined;
                if (widget && widgetDeletable(widget))
                    layoutItems.push(
                        { kind: "separator" },
                        {
                            kind: "item",
                            id: SIDEBAR_WIDGET_MENU_DELETE,
                            label: t().app.widgetsHost.deleteWidget,
                            icon: "trash",
                            danger: true,
                        },
                    );
                const own = rowMenuItemsOf(item);
                return layoutItems.length === 0
                    ? own
                    : [
                          ...layoutItems,
                          ...(own.length > 0 ? ([{ kind: "separator" }] as const) : []),
                          ...own,
                      ];
            }}
            // Each heading makes its own kind of thing on the Happy Agent it
            // names: a bot is named on a surface of its own, a project is chosen
            // from this machine's folders.
            onSectionAction={(sectionId, source) => {
                // An empty pinned list offers to go.
                const widgetId = sidebarLayoutWidgetOfSection(sectionId);
                if (widgetId !== undefined) {
                    if (source === "empty") sidebarLayoutStore.widgetRemove(widgetId);
                    return;
                }
                if (sectionId === "messaging-channels") return messagingStore.channelCreateOpen();
                if (sectionId === "messaging-dms") return messagingStore.dmCreateOpen();
                const section = happyAgentSectionParse(sectionId);
                if (!section) return;
                // Folding the list is this window's own record, whatever the
                // machine behind it is doing. The Tasks heading's second
                // control browses instead, below.
                if (source === "secondary" && section.kind !== "tasks") {
                    sidebarCollapseStore.rowCollapseToggle(sectionId);
                    return;
                }
                const happyAgent = happyAgentOf(section.happyAgentId);
                // A server that wants a new sign-in offers exactly that.
                if (happyAgent?.signIn && props.happyAgents.happyAgentSignIn) {
                    if (happyAgent.signIn.phase === "browser")
                        props.happyAgents.happyAgentSignInCancel?.(happyAgent.id);
                    else props.happyAgents.happyAgentSignIn(happyAgent.id);
                    return;
                }
                if (happyAgent?.status !== "connected") {
                    props.onSettingsOpen();
                    return;
                }
                const workspace = happyAgent.session?.workspace;
                if (!workspace) return;
                if (section.kind === "bots") {
                    // Cloud makes bots through its Chief of Staff: the + writes
                    // the request into that conversation's draft and opens it.
                    if (happyAgent.happyCloud)
                        void workspace
                            .chiefOfStaffDraftAppend({ kind: "botCreate" })
                            .catch(() => undefined);
                    else props.onBotCreateOpen?.(happyAgent.id);
                } else if (section.kind === "tasks") {
                    if (source !== "secondary" && happyAgentTaskCreateSupported(happyAgent))
                        props.onTaskCreateOpen?.(happyAgent.id);
                    else workspace.taskBrowseOpen();
                } else workspace.projectAdd();
            }}
            itemRename={{
                actionId: ROW_MENU_RENAME,
                onSubmit: (item, name) => {
                    const row = happyAgentItemParse(item.id);
                    const happyAgent = happyAgentOf(row.happyAgentId);
                    const workspace = happyAgent?.session?.workspace;
                    if (happyAgent?.status !== "connected" || !workspace) return;
                    const task = happyAgent.tasks?.find((entry) => entry.workspaceId === row.id);
                    if (task) {
                        void workspace.taskRename(task.id, name).catch(() => undefined);
                        return;
                    }
                    const bot = happyAgent.bots.find((entry) => entry.workspaceId === row.id);
                    if (bot) {
                        void workspace.botRename(bot.id, name).catch(() => undefined);
                        return;
                    }
                    const owner = rowOwnerFind(happyAgent.projects, row.id);
                    if (!owner) return;
                    void (
                        owner.worktreeId
                            ? workspace.worktreeRename(owner.project.id, owner.worktreeId, name)
                            : workspace.projectRename(owner.project.id, name)
                    ).catch(() => undefined);
                },
            }}
            onItemMenuSelect={(item, actionId) => {
                const layoutKey = sidebarLayoutKeyOf(item.id);
                if (layoutKey?.startsWith("widget:") && actionId === SIDEBAR_WIDGET_MENU_DELETE) {
                    widgetsStore?.widgetDeleteConfirmOpen(
                        layoutKey.slice("widget:".length) as never,
                    );
                    return;
                }
                if (layoutKey && actionId === SIDEBAR_LAYOUT_MENU_SHARE) {
                    sidebarShareOf(layoutKey)?.();
                    return;
                }
                if (layoutKey && sidebarLayoutMenuSelect(sidebarLayoutStore, layoutKey, actionId)) {
                    if (actionId === SIDEBAR_LAYOUT_MENU_REMOVE) sidebarRemovedClose(item.id);
                    return;
                }
                rowMenuSelect(item, actionId);
            }}
            // The Bots heading's menu of hidden bots puts one, or all, back.
            onSectionMenuSelect={(sectionId, _source, actionId) => {
                if (sectionId === "messaging-dms") {
                    const shown = messagingSectionMenuShown(actionId);
                    if (shown) messagingStore.channelHiddenUpdate(shown, false);
                    return;
                }
                const section = happyAgentSectionParse(sectionId);
                if (section?.kind !== "bots") return;
                const happyAgent = happyAgentOf(section.happyAgentId);
                if (!happyAgent) return;
                for (const bot of happyAgent.bots)
                    if (
                        actionId === BOTS_MENU_SHOW_ALL ||
                        actionId === `${BOTS_MENU_SHOW_PREFIX}${bot.id}`
                    )
                        attentionStore.botHiddenUpdate(happyAgent.id, bot.id, false);
            }}
            // Addressing a group opens the tab it was left on, so a list row
            // lands back where the reader was rather than on an empty screen.
            // Once every remembered tab is gone, its first session is what the
            // group still has to show.
            onItemSelect={(id) => {
                sidebarLayoutOpened(id);
                rowSelect(id);
            }}
            // Pointing at a row loads the conversation it would open, so that
            // selecting it shows the conversation at once.
            onItemIntent={(id) => {
                const row = happyAgentItemParse(id);
                const happyAgent = happyAgentOf(row.happyAgentId);
                if (happyAgent?.status !== "connected") return;
                const chatId = rowDestination(happyAgent, row.id)?.chatId;
                if (chatId !== undefined)
                    happyAgent.session?.workspace.conversationPrefetch(
                        chatId as HappyAgentSessionId,
                    );
            }}
            // Each connected Happy Agent reads ahead the conversations of its
            // rows on screen, then the ones just off it.
            onRowsVisibleChange={(rows) => {
                for (const happyAgent of directory.happyAgents) {
                    if (happyAgent.status !== "connected") continue;
                    happyAgent.session?.workspace.sidebarRowsUpdate(
                        sidebarReadAheadRows(rows, (itemId) => {
                            const row = happyAgentItemParse(itemId);
                            if (row.happyAgentId !== happyAgent.id) return undefined;
                            return rowDestination(happyAgent, row.id)?.chatId;
                        }),
                    );
                }
            }}
            onItemAction={(id) => {
                const layoutKey = sidebarLayoutKeyOf(id);
                // A layout entry's ✕ takes it out of the sidebar and closes
                // it on screen: the thread, channel or direct message itself
                // is left alone. A draft has nobody else, so its ✕ discards
                // it, as its menu's Discard does, which closes it too.
                if (layoutKey && sidebarLayoutTopRows.has(id)) {
                    const draft = layoutKey.startsWith("task:")
                        ? active?.tasks?.find(
                              (task) => `task:${task.id}` === layoutKey && task.draft === true,
                          )
                        : undefined;
                    const draftWorkspace = active?.session?.workspace;
                    if (draft && draftWorkspace && active?.status === "connected") {
                        void draftWorkspace.taskArchive(draft.id).catch(() => undefined);
                        return;
                    }
                    sidebarLayoutStore.itemRemove(layoutKey);
                    if (layoutKey.startsWith("space:")) {
                        const opened = navigation.opened.find(
                            (item) => spaceRowId(item.spaceId) === id,
                        );
                        if (opened && spaces) spaces.shortcutRemove(opened.spaceId);
                    }
                    sidebarRemovedClose(id);
                    return;
                }
                if (layoutKey?.startsWith("space:")) sidebarLayoutStore.itemRemove(layoutKey);
                const opened = navigation.opened.find((item) => spaceRowId(item.spaceId) === id);
                if (opened && spaces) {
                    spaces.shortcutRemove(opened.spaceId);
                    sidebarRemovedClose(id);
                    return;
                }
                if (layoutKey?.startsWith("space:")) return;
                const row = happyAgentItemParse(id);
                const happyAgent = happyAgentOf(row.happyAgentId);
                if (!happyAgent) return;
                if (happyAgent.status !== "connected") return;
                const workspace = happyAgent.session?.workspace;
                // The control on a task leaves it — the reader's own list
                // loses the row, and the task carries on for everyone else. A
                // draft has nobody else, so its control discards it instead.
                const task = happyAgent.tasks?.find((entry) => entry.workspaceId === row.id);
                if (task && workspace) {
                    void (
                        task.draft === true
                            ? workspace.taskArchive(task.id)
                            : workspace.taskLeave(task.id)
                    ).catch(() => undefined);
                    return;
                }
                const owner = rowOwnerFind(happyAgent.projects, row.id);
                if (!owner || !workspace) return;
                // The plus on a project adds a worktree; the control on a
                // worktree archives it.
                void (
                    owner.worktreeId
                        ? workspace.worktreeArchive(owner.project.id, owner.worktreeId)
                        : workspace.worktreeCreate(owner.project.id)
                ).catch(() => undefined);
            }}
            // The cog on a project row. Only project rows carry one, and the
            // settings surface is the same one the row's menu opens.
            onItemSecondaryAction={(id) => {
                const row = happyAgentItemParse(id);
                const happyAgent = happyAgentOf(row.happyAgentId);
                if (!happyAgent) return;
                if (happyAgent.status !== "connected") return;
                const workspace = happyAgent.session?.workspace;
                const owner = rowOwnerFind(happyAgent.projects, row.id);
                if (!owner || owner.worktreeId || !workspace) return;
                workspace.renameOpen(owner.project.id, undefined);
            }}
            {...(props.navigationOrder
                ? {
                      onActionReorder: (move: SidebarReorder) => {
                          props.navigationOrder?.itemReorder(
                              move.id,
                              move.afterId,
                              pinned.map((row) => row.id),
                          );
                      },
                  }
                : {})}
            onItemReorder={(sectionId, move) => {
                if (sidebarLayoutSectionIs(sectionId)) {
                    // A nested row still travels among its siblings, as before.
                    if (move.parentId) {
                        const workspace =
                            active?.status === "connected" ? active.session?.workspace : undefined;
                        if (!workspace) return;
                        void workspace
                            .subtaskReorder(
                                happyAgentItemParse(move.id).id as HappyAgentSessionId,
                                move.afterId === null
                                    ? null
                                    : (happyAgentItemParse(move.afterId).id as HappyAgentSessionId),
                            )
                            .catch(() => undefined);
                        return;
                    }
                    const key = sidebarLayoutKeyOf(move.id);
                    const widgetId = sidebarLayoutPlaceOf(sectionId);
                    if (!key || widgetId === undefined || !sidebarLayoutShown) return;
                    sidebarLayoutStore.itemMove(
                        key,
                        widgetId,
                        sidebarLayoutAfterOf(
                            sidebarLayout,
                            sidebarLayoutShown,
                            sectionId,
                            key,
                            move.afterId,
                        ),
                    );
                    return;
                }
                const section = happyAgentSectionParse(sectionId);
                if (!section) return;
                const happyAgent = happyAgentOf(section.happyAgentId);
                if (happyAgent?.status !== "connected") return;
                // Nothing in the first group moves.
                if (section.kind === "surfaces") return;
                const workspace = happyAgent.session?.workspace;
                if (!workspace) return;
                const moved = happyAgentItemParse(move.id).id;
                const after = move.afterId === null ? null : happyAgentItemParse(move.afterId).id;
                // A task's row is addressed by its workspace, the way a bot's
                // is, and the move lands in the reader's own order — nobody
                // else's list changes.
                if (section.kind === "tasks") {
                    if (move.parentId) {
                        void workspace
                            .subtaskReorder(
                                moved as HappyAgentSessionId,
                                after as HappyAgentSessionId | null,
                            )
                            .catch(() => undefined);
                        return;
                    }
                    const taskOf = (workspaceId: string | null) =>
                        workspaceId === null
                            ? undefined
                            : happyAgent.tasks?.find((task) => task.workspaceId === workspaceId);
                    const movedTask = taskOf(moved);
                    if (!movedTask) return;
                    void workspace
                        .taskReorder(movedTask.id, taskOf(after)?.id ?? null)
                        .catch(() => undefined);
                    return;
                }
                // A bot's row is addressed by its workspace, so the move the
                // sidebar reports names workspaces and the bots behind them are
                // what is actually arranged.
                if (section.kind === "bots") {
                    // A nested drag only ever rearranges one parent's children,
                    // so it is a subtask moved among its siblings. Its row is
                    // addressed by its conversation, which is the task.
                    if (move.parentId) {
                        void workspace
                            .subtaskReorder(
                                moved as HappyAgentSessionId,
                                after as HappyAgentSessionId | null,
                            )
                            .catch(() => undefined);
                        return;
                    }
                    const botOf = (workspaceId: string | null) =>
                        workspaceId === null
                            ? undefined
                            : happyAgent.bots.find((bot) => bot.workspaceId === workspaceId);
                    const movedBot = botOf(moved);
                    if (!movedBot) return;
                    void workspace
                        .botReorder(movedBot.id, botOf(after)?.id ?? null)
                        .catch(() => undefined);
                    return;
                }
                // A drag inside a project rearranges its worktrees; a drag
                // at the top level rearranges the projects themselves.
                void (
                    move.parentId
                        ? workspace.worktreeReorder(
                              happyAgentItemParse(move.parentId).id as HappyAgentProjectId,
                              moved as HappyAgentWorktreeId,
                              after as HappyAgentWorktreeId | null,
                          )
                        : workspace.projectReorder(
                              moved as HappyAgentProjectId,
                              after as HappyAgentProjectId | null,
                          )
                ).catch(() => undefined);
            }}
            // A row is folded shut by this window's own record, so a project
            // whose checkouts are hidden stays hidden as its Happy Agent comes and goes.
            onItemCollapseToggle={(id: string) => {
                if (props.sidebarCollapse) sidebarCollapseStore.rowCollapseToggle(id);
            }}
            sections={sidebarHolding ? [] : sidebarSections}
        />
    );

    // What the palette is about. The update is
    // offered only once it is downloaded and there is something to apply it
    // with, which is the same test the sidebar's own update control makes.
    const paletteSubject: HappyAgentPaletteSubject = {
        happyCloud: active?.happyCloud === true,
        bots: active?.bots ?? [],
        tasks: active?.tasks ?? NO_TASKS,
        chatId: props.chatId,
        groupId: props.groupId,
        happyAgentId: active?.id ?? props.happyAgentId,
        online: activeAvailability?.online === true,
        projects: active?.projects ?? NO_PROJECTS,
        updateReady:
            props.update?.status === "downloaded" && props.onUpdateApply
                ? { action: props.update.action, version: props.update.version }
                : undefined,
        workspace: active?.session?.workspace,
        ...(active?.session?.clock ? { clock: active.session.clock } : {}),
        surfaceCatalog: surfaceCatalogStore,
        messaging,
        ...(automata.availability === "available" && props.onAutomatonOpen
            ? { automata: automata.automata }
            : {}),
        ...(spaces && props.onSpaceOpen ? { spaces: navigation } : {}),
        onMessagingChannelOpen: (channelId, messageId) => {
            messagingChannelOpen(channelId);
            // A message found in it opens the channel at that message.
            if (messageId !== undefined && active?.session?.messageWindowSupported?.())
                void active.session
                    .messagingChannel?.(channelId)
                    ?.messageReveal(messageId)
                    .catch(() => undefined);
        },
        ...(active?.session?.artifacts ? { artifacts: active.session.artifacts.search() } : {}),
        ...(active?.session?.artifacts
            ? { artifactTitles: active.session.artifacts.titles() }
            : {}),
        ...(active?.session?.search ? { search: active.session.search } : {}),
        ...(active?.session?.messageWindowSupported?.() ? { messageReveal: true } : {}),
        ...(active?.session?.botConversationEnsure && props.onHappyLinkOpen
            ? {
                  onBotOpen: (botId: string) => {
                      const ensure = active.session?.botConversationEnsure;
                      const open = props.onHappyLinkOpen;
                      if (!ensure || !open) return;
                      // A bot the reader has never talked to: the server makes
                      // their conversation with it, which opens by its link.
                      void ensure(botId)
                          .then((agentId) => {
                              if (agentId !== undefined) open(`happy://agents/${agentId}`);
                          })
                          .catch(() => undefined);
                  },
              }
            : {}),
        workspaceCreateProjectId: workspaceCreateTarget?.projectId,
        taskCreateAvailable: taskCreateTarget !== undefined,
        // A window that keeps no fold of its own leaves it to the shell, which
        // nothing outside it can reach, so no row offers it.
        ...(props.sidebarVisibility && !props.chatWindow
            ? { sidebar: { hidden: sidebarVisibility.hidden } }
            : {}),
        // What the sidebar on screen lists at its top level, so the palette
        // offers those rows first and wears their marks.
        sidebarListing: {
            botsHidden: new Set(
                (active?.bots ?? [])
                    .filter(
                        (bot) => happyAgentBotAttention(attention, active!.id, bot.id) === "hidden",
                    )
                    .map((bot) => bot.id as string),
            ),
            projectsHidden: projectsVisibilityConnection(
                projectsVisibility,
                active?.id ?? props.happyAgentId,
            ).projectsHidden,
        },
    };
    const paletteActions: HappyAgentPaletteActions = {
        appearance: props.appearance,
        attention: attentionStore,
        experiments: experimentsStore,
        happyAgentOnline: activeHappyAgentOnline,
        onChatSelect: props.onChatSelect,
        onFileSelect: props.onFileSelect,
        onSettingsOpen: props.onSettingsOpen,
        onSettingsSectionOpen: props.onSettingsSectionOpen,
        onUpdateApply: props.onUpdateApply,
        onTaskCreateOpen: props.onTaskCreateOpen,
        onSurfaceOpen: props.onSurfaceOpen,
        ...(artifactOpen ? { onArtifactOpen: artifactOpen } : {}),
        ...(spaces ? { onSpaceOpen: props.onSpaceOpen } : {}),
        ...(props.onUserProfileOpen ? { onUserProfileOpen: props.onUserProfileOpen } : {}),
        ...(props.onHappyLinkOpen ? { onHappyLinkOpen: props.onHappyLinkOpen } : {}),
        ...(props.onAutomatonOpen ? { onAutomatonOpen: props.onAutomatonOpen } : {}),
        ...(props.onSurfaceOpen && active?.session?.surfaces
            ? {
                  onVaultItemOpen: (happyAgentId: string, surfaceId: string, itemId: string) => {
                      // The vault opens on the item, waiting for its tree if it has not been read.
                      active.session?.surfaces
                          ?.vault(surfaceId as HappyAgentSurfaceId)
                          .itemOpen(itemId as HappyAgentVaultItemId);
                      props.onSurfaceOpen?.(happyAgentId, surfaceId);
                  },
              }
            : {}),
        store: commandPaletteStore,
        settings: settingsStore,
        sidebarVisibility: sidebarVisibilityStore,
        titleShimmer: titleShimmerStore,
    };

    // Which screen the window is showing. It is a value rather than a set of
    // early returns because the window's own dialogs are mounted beside it: a
    // surface that answers on one route and not another is not a window-level
    // surface at all.
    const routeContent = (): ReactNode => {
        if (props.messagingChannelId !== undefined) {
            const id = props.messagingChannelId as HappyMessagingChannelId;
            const store = active?.session?.messagingChannel?.(id);
            const side = active?.session?.messagingSide?.(id);
            const callsHistory = callsStore
                ? messagingStore.callsHistory(id, callRecordingPlayerOpen)
                : undefined;
            const entry = messagingEntryOf(messagingRowId(id));
            const title = entry
                ? happyMessagingChannelTitle(entry.channel, messaging.people, messaging.viewerId)
                : t().app.view.messaging;
            const channelPins = active?.session?.messagePins?.({ kind: "channel", channelId: id });
            const channelViewers = active?.session?.viewers;
            const channelReceipts = active?.session?.receipts?.({ kind: "channel", channelId: id });
            const channelTyping = active?.session?.typing?.({ kind: "channel", channelId: id });
            const frame = (content: ReactNode) => (
                <HappyMessagingPane
                    {...((channelViewers || channelReceipts) && store
                        ? {
                              viewers: (
                                  <>
                                      {channelReceipts ? (
                                          <ReceiptsSlot store={channelReceipts} />
                                      ) : null}
                                      {channelViewers ? (
                                          <HappyAgentViewersSlot
                                              compact
                                              target={{ type: "channel", id }}
                                              viewers={channelViewers}
                                          />
                                      ) : null}
                                  </>
                              ),
                          }
                        : {})}
                    {...(channelPins && store
                        ? {
                              pins: (
                                  <ChannelPinnedMessagesSlot
                                      agentName={() => "Happy"}
                                      channel={store}
                                      onOpen={(messageId) =>
                                          void store
                                              .messageReveal(
                                                  messageId as import("happy-desktop-state").HappyMessagingMessageId,
                                              )
                                              .catch(() => undefined)
                                      }
                                      {...(active?.session?.artifacts
                                          ? { people: active.session.artifacts.people() }
                                          : {})}
                                      store={channelPins}
                                  />
                              ),
                          }
                        : {})}
                    entry={entry}
                    iconOffered={
                        entityAvatars !== undefined &&
                        (messaging.owner || entry?.membership.role === "admin")
                    }
                    label={title}
                    onMenuSelect={(action) =>
                        messagingMenuSelect(
                            messagingStore,
                            id,
                            action,
                            messagingSettingsOpen,
                            messagingIconChange,
                        )
                    }
                    {...(props.onHappyLinkOpen
                        ? {
                              onAgentOpen: (agentId: string) =>
                                  props.onHappyLinkOpen?.(`happy://agents/${agentId}`),
                          }
                        : {})}
                    snapshot={messaging}
                    store={store}
                    {...(callsStore && callsHistory && store
                        ? {
                              call: (
                                  <AppHappyCallButton
                                      channelId={id}
                                      history={callsHistory}
                                      store={callsStore}
                                      {...(active?.status === "connected"
                                          ? {}
                                          : { unavailable: happyAgentCallUnavailable(active) })}
                                  />
                              ),
                          }
                        : {})}
                >
                    {content}
                </HappyMessagingPane>
            );
            const mediaSource = active?.session?.messagingMedia
                ? (
                      digest: HappyMessagingFileDigest,
                      variant?: "preview" | "poster",
                  ): string | undefined => active.session?.messagingMedia?.(id, digest, variant)
                : undefined;
            const externalOpen = props.onExternalLinkOpen ?? openExternalLink;
            if (!store)
                return frame(
                    <EmptyState
                        title={t().app.view.messagingUnavailable}
                        description={t().app.view.messagingUnsupported}
                        icon="chat"
                    />,
                );
            const workspaceList = active?.session?.workspace.get().list;
            return (
                <HappyMessagingView
                    onSpaceOpen={spaceOpen}
                    {...(props.onHappyLinkOpen ? { onHappyLinkOpen: props.onHappyLinkOpen } : {})}
                    {...(active?.session?.messageWindowSupported?.()
                        ? {
                              onMessageLinkCopy: (messageId: string) =>
                                  void navigator.clipboard?.writeText(
                                      happyMessageLinkFormat({
                                          kind: "channel",
                                          channelId: id,
                                          messageId,
                                      }),
                                  ),
                          }
                        : {})}
                    {...(active?.session?.reactionsSupported?.() ? { reactions: true } : {})}
                    {...(channelPins ? { pins: channelPins } : {})}
                    {...(channelReceipts ? { receipts: channelReceipts } : {})}
                    {...(channelTyping ? { typing: channelTyping } : {})}
                    key={id}
                    store={store}
                    owner={messaging.owner}
                    frame={frame}
                    {...(side
                        ? {
                              side: {
                                  store: side,
                                  pane: (items: readonly HappyMessagingChannelItem[]) => (
                                      <HappyMessagingSidePane
                                          {...(active?.session?.artifacts
                                              ? { artifacts: active.session.artifacts }
                                              : {})}
                                          {...(props.artifactPage
                                              ? { artifactPage: props.artifactPage }
                                              : {})}
                                          {...(props.browserContent
                                              ? { browserContent: props.browserContent }
                                              : {})}
                                          browserConnectionId={active?.remoteId ?? null}
                                          channelId={id}
                                          items={items}
                                          {...(mediaSource ? { mediaSource } : {})}
                                          clock={active!.session!.clock}
                                          {...(props.onBrowserSettingsOpen
                                              ? {
                                                    onBrowserSettingsOpen:
                                                        props.onBrowserSettingsOpen,
                                                }
                                              : {})}
                                          onExternalOpen={externalOpen}
                                          onFileDownload={(file) =>
                                              void store
                                                  .attachmentDownload(file)
                                                  .catch(() => undefined)
                                          }
                                          places={{
                                              bots: workspaceList?.bots ?? [],
                                              projects: active?.projects ?? [],
                                              tasks: workspaceList?.tasks ?? [],
                                          }}
                                          people={messaging.people}
                                          {...(messaging.viewerId === undefined
                                              ? {}
                                              : { viewerId: messaging.viewerId })}
                                          {...(active?.happyCloud && active.session?.userProfile
                                              ? { userProfile: active.session.userProfile }
                                              : {})}
                                          onProfileTaskOpen={(task) => taskOpen(task.id)}
                                          onMessage={(userId) =>
                                              void messagingStore
                                                  .dmOpen([userId])
                                                  .then(messagingChannelOpen, () => undefined)
                                          }
                                          store={side}
                                      />
                                  ),
                              },
                              // A web link the reader sends to the side pane by
                              // its menu lands beside the channel, as a plain
                              // click on it does.
                              onLinkOpen: (url: string, placement: LinkOpenPlacement) => {
                                  if (placement === "browser") externalOpen(url);
                                  else side.pageOpen(url);
                              },
                              linkOpenDefault: settings.linkOpenPlacement,
                          }
                        : {})}
                    {...(active?.session?.artifacts && artifactOpen
                        ? {
                              artifacts: {
                                  titles: active.session.artifacts.titles(),
                                  inline: active.session.artifacts.inline(),
                                  open: (artifactId: string) => artifactOpen(active.id, artifactId),
                                  ...(active.instanceId === undefined
                                      ? {}
                                      : { instanceId: active.instanceId }),
                                  ...(active.webOrigin === undefined
                                      ? {}
                                      : { webOrigin: active.webOrigin }),
                              },
                          }
                        : {})}
                    {...(mediaSource ? { mediaSource } : {})}
                    {...(callsStore && callsHistory
                        ? { calls: { store: callsStore, history: callsHistory } }
                        : {})}
                    {...(active?.status === "connected"
                        ? {}
                        : { unavailable: happyAgentCallUnavailable(active) })}
                    {...(active && props.onUserProfileOpen
                        ? {
                              onPersonOpen: (userId: string) =>
                                  props.onUserProfileOpen?.(active.id, userId),
                          }
                        : {})}
                />
            );
        }
        // The workbench belongs to no machine and needs no connection: it renders the
        // component pages themselves, so it is independent of every Happy Agent.
        if (props.blueprintOpen)
            return (
                <>
                    {desktop ? <WindowDragRegion /> : null}
                    <BlueprintView />
                </>
            );

        // Naming a bot belongs to the addressed machine — it is the machine the
        // bot will live on — so it is shown only while that machine has a
        // workspace to answer through. There is deliberately nothing else on the
        // surface: what it is called is the only thing being decided here.
        if (props.botCreateOpen && active?.session?.workspace)
            return (
                <CreationTabbedPane label={t().app.view.newBot}>
                    <HappyAgentCreateBotSurface
                        happyAgentOnline={activeHappyAgentOnline}
                        providerUsage={active.session.providerUsage}
                        modelUses={active.session.modelUses}
                        cloudUsage={active.session.cloudUsage?.()}
                        cloudProviders={active.session.cloudProviders?.()}
                        workspace={active.session.workspace}
                        {...(activeAvailability?.refusal === undefined
                            ? {}
                            : { unavailable: activeAvailability.refusal })}
                    />
                </CreationTabbedPane>
            );

        // A task is made on the addressed machine, as a bot is. A bug report is
        // a task with its own draft, on the same surface.
        if ((props.taskCreateOpen || props.bugReportCreateOpen) && active?.session?.workspace)
            return (
                <CreationTabbedPane
                    label={
                        props.bugReportCreateOpen
                            ? t().app.view.bugReport
                            : t().app.newTabFlow.title
                    }
                >
                    <HappyAgentCreateTaskSurface
                        purpose={props.bugReportCreateOpen ? "bugReport" : "task"}
                        happyAgentOnline={activeHappyAgentOnline}
                        providerUsage={active.session.providerUsage}
                        modelUses={active.session.modelUses}
                        cloudUsage={active.session.cloudUsage?.()}
                        cloudProviders={active.session.cloudProviders?.()}
                        workspace={active.session.workspace}
                        {...(activeAvailability?.refusal === undefined
                            ? {}
                            : { unavailable: activeAvailability.refusal })}
                    />
                </CreationTabbedPane>
            );

        if (props.spacesOpen && spaceSurface)
            return (
                <HappyAgentSpacesSurface
                    {...spaceSurface}
                    {...(props.spaceId
                        ? {
                              spaceId: props.spaceId,
                              serverUrl: active?.serverUrl,
                              preview: props.spacePreview === true,
                          }
                        : {})}
                />
            );

        // The artifacts belong to the addressed machine, like its inbox. A
        // machine that keeps none says so here rather than showing an empty
        // catalog, in case its address was reached some other way. Their
        // headers carry controls — Back, History, Delete — so the headers
        // themselves are the window's drag band; a drag overlay would sit on
        // those controls and take every click.
        if (props.artifactsOpen && active?.session?.artifacts) {
            const artifacts = active.session.artifacts;
            return (
                <>
                    <HappyAgentArtifactsSurface
                        artifacts={artifacts}
                        {...(artifactLiveTabOpen ? { onLiveOpen: artifactLiveTabOpen } : {})}
                        {...(props.browserContent
                            ? {
                                  artifactLive: artifactLiveRendererCreate(
                                      props.browserContent,
                                      active.remoteId ?? null,
                                  ),
                              }
                            : {})}
                        {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                        {...(props.artifactId === undefined
                            ? {}
                            : { artifactId: props.artifactId as HappyAgentArtifactId })}
                        {...(active.instanceId === undefined
                            ? {}
                            : { instanceId: active.instanceId })}
                        {...(active.webOrigin === undefined ? {} : { webOrigin: active.webOrigin })}
                        onArtifactClose={() => props.onArtifactClose?.(active.id)}
                        onArtifactOpen={(artifactId) =>
                            props.onArtifactOpen?.(active.id, artifactId)
                        }
                        places={{
                            bots: active.bots,
                            projects: active.projects,
                            tasks: active.tasks ?? [],
                        }}
                    />
                </>
            );
        }

        // A person's profile belongs to the Happy Cloud server they are on; a
        // server without profiles shows nothing here, as it offers no way in.
        const userProfileStore =
            props.userProfileId !== undefined && active?.happyCloud
                ? active.session?.userProfile?.(props.userProfileId)
                : undefined;
        if (userProfileStore && active?.session && props.userProfileId !== undefined)
            return (
                <>
                    {desktop ? <WindowDragRegion /> : null}
                    <HappyAgentUserProfileSurface
                        key={props.userProfileId}
                        {...userProfileIdentityOf(
                            props.userProfileId,
                            active.session
                                .team?.()
                                .members.find((member) => member.id === props.userProfileId),
                        )}
                        clock={active.session.clock}
                        onTaskOpen={(task) => taskOpen(task.id)}
                        store={userProfileStore}
                    />
                </>
            );

        // The team's handbook, a page of the window: its home, or the page the
        // address names. Each page opened is a step the window's Back returns from.
        if (props.handbookOpen && active?.session) {
            const session = active.session;
            const handbook = session.handbook?.();
            if (!handbook)
                return (
                    <EmptyState
                        description={t().app.newTabFlow.notOnServer}
                        icon="book"
                        size="panel"
                        title={t().app.handbook.handbook}
                    />
                );
            return (
                <AppHandbookTab
                    clock={session.clock}
                    handbook={handbook}
                    {...(props.handbookItemId === undefined
                        ? {}
                        : { itemId: props.handbookItemId })}
                    onItemOpen={(itemId) => props.onHandbookOpen?.(active.id, itemId)}
                    {...(session.surfaces ? { surfaceCatalog: session.surfaces.catalog() } : {})}
                    {...(session.team ? { team: session.team() } : {})}
                    workspace={session.workspace}
                />
            );
        }

        // What the server's memory holds, read only. Opening an entity is an
        // address of its own, so Back and Forward walk the entities opened.
        if (props.memoryOpen && active?.session) {
            const teamMemory = active.session.teamMemory?.();
            if (!teamMemory)
                return (
                    <EmptyState
                        description={t().surfaces.memory.unsupportedDescription}
                        icon="memory"
                        size="panel"
                        title={t().surfaces.memory.unsupportedTitle}
                    />
                );
            return (
                <HappyAgentMemorySurface
                    actions={widgetActions}
                    available={memoryAvailable}
                    {...(props.memoryEntityId === undefined
                        ? {}
                        : { entityId: props.memoryEntityId })}
                    memory={teamMemory}
                    onEntitySelect={(entityId) => props.onMemoryOpen?.(active.id, entityId)}
                />
            );
        }

        // Every vault on the server the reader can see, in one page.
        if (props.filesOpen && active?.session) {
            const surfaces = active.session.surfaces;
            if (!surfaces)
                return (
                    <EmptyState
                        description={t().surfaces.files.unsupportedDescription}
                        icon="vault"
                        size="panel"
                        title={t().surfaces.files.unsupportedTitle}
                    />
                );
            return (
                <HappyAgentFilesSurface
                    {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                    clock={active.session.clock}
                    onPlaceOpen={(surfaceId, itemId) =>
                        props.onFilesOpen?.(active.id, surfaceId, itemId)
                    }
                    surfaces={surfaces}
                    {...(props.filesVaultId === undefined ? {} : { vaultId: props.filesVaultId })}
                />
            );
        }

        // Every widget on the addressed Happy Cloud server. Agents make them:
        // asking for one writes the request into the Chief of Staff's draft,
        // unsent, and opens that conversation.
        if (props.widgetsOpen && active?.session) {
            const session = active.session;
            if (!widgetsStore)
                return (
                    <EmptyState
                        description={t().app.widgetsHost.noneDescription}
                        icon="widget"
                        size="panel"
                        title={t().app.widgetsHost.noneTitle}
                    />
                );
            return (
                <HappyAgentWidgetsSurface
                    actions={widgetActions}
                    chiefOfStaffName={active?.chiefOfStaffName}
                    deletable={widgetDeletable}
                    {...(props.widgetId === undefined ? {} : { focusedId: props.widgetId })}
                    onCreate={() =>
                        void session.workspace
                            .chiefOfStaffDraftAppend({ kind: "widgetCreate" })
                            .catch(() => undefined)
                    }
                    {...(sidebarLayoutStore === happyAgentSidebarLayoutStoreNone
                        ? {}
                        : { sidebarLayout: sidebarLayoutStore })}
                    widgets={widgetsStore}
                />
            );
        }

        // Every automation on the addressed Happy Cloud server. Only the Chief
        // of Staff makes them: asking for one writes the request into that
        // conversation's draft and opens it.
        if (props.automationsOpen && active?.session) {
            const session = active.session;
            const serverAutomata = session.automata?.();
            if (!serverAutomata)
                return (
                    <EmptyState
                        description={t().app.view.automationsUnsupported}
                        icon="zap"
                        size="panel"
                        title={t().app.view.noAutomationsHere}
                    />
                );
            return (
                <HappyAgentAutomationsSurface
                    automata={serverAutomata}
                    chiefOfStaffName={active.chiefOfStaffName}
                    clock={session.clock}
                    team={session.team?.()}
                    onAutomationOpen={(automatonId) => {
                        sidebarLayoutOpened(automatonRowId(automatonId));
                        props.onAutomatonOpen?.(active.id, automatonId);
                    }}
                    onAutomationCreate={() =>
                        void session.workspace
                            .chiefOfStaffDraftAppend({ kind: "automatonCreate" })
                            .catch(() => undefined)
                    }
                />
            );
        }

        // An automaton belongs to the addressed Happy Cloud server, as its
        // pipelines do. Its page is its canvas and its chat, never its transcript.
        if (props.automatonId !== undefined && active?.session) {
            const session = active.session;
            const serverAutomata = session.automata?.();
            if (!serverAutomata)
                return (
                    <EmptyState
                        description={t().app.view.automataUnsupported}
                        icon="spark"
                        size="panel"
                        title={t().app.view.noAutomataHere}
                    />
                );
            return (
                <HappyAgentAutomatonSurface
                    key={props.automatonId}
                    automata={serverAutomata}
                    team={session.team?.()}
                    viewers={session.viewers}
                    shares={session.shares?.()}
                    automatonId={props.automatonId}
                    // Its page has no pane beside its chat and canvas: what a
                    // link in either names opens over the window, in the window's peek.
                    linksHost={(location, page) => (
                        <HappyAgentAutomatonPeekHost
                            appearance={appearance.appearance}
                            artifacts={artifactsAvailable ? session.artifacts : undefined}
                            {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                            {...(props.browserContent
                                ? {
                                      artifactLive: artifactLiveRendererCreate(
                                          props.browserContent,
                                          active.remoteId ?? null,
                                      ),
                                  }
                                : {})}
                            happyAgentOnline={activeHappyAgentOnline}
                            {...(props.htmlPreview ? { htmlPreview: props.htmlPreview } : {})}
                            {...(props.mediaWindow ? { mediaWindow: props.mediaWindow } : {})}
                            instanceId={active.instanceId}
                            linkOpen={(url) =>
                                isHappyUrl(url)
                                    ? props.onHappyLinkOpen?.(url)
                                    : (props.onExternalLinkOpen ?? openExternalLink)(url)
                            }
                            location={location}
                            {...(props.onArtifactOpen
                                ? {
                                      onArtifactMain: (artifactId: HappyAgentArtifactId) =>
                                          props.onArtifactOpen?.(active.id, artifactId),
                                  }
                                : {})}
                            onChatMain={(groupId, agentId) =>
                                props.onChatSelect(active.id, groupId, agentId)
                            }
                            onExternalLinkOpen={props.onExternalLinkOpen ?? openExternalLink}
                            place={workspacePlace}
                            places={{
                                bots: active.bots,
                                projects: active.projects,
                                tasks: active.tasks ?? [],
                            }}
                            platform={props.platform}
                            webOrigin={active.webOrigin}
                            workspace={session.workspace}
                        >
                            {page}
                        </HappyAgentAutomatonPeekHost>
                    )}
                    chatConversation={(location, automatonName, reply, peeks) => (
                        <HappyAgentSurfaceChat
                            onArtifactBeside={(artifactId, version) =>
                                peeks?.open({
                                    kind: "reference",
                                    reference: {
                                        kind: "artifact",
                                        id: artifactId,
                                        ...(version === undefined ? {} : { version }),
                                    },
                                })
                            }
                            onFileOpen={(path, selection) =>
                                peeks?.open({
                                    kind: "file",
                                    path,
                                    ...(selection === undefined ? {} : { selection }),
                                })
                            }
                            onFileLinkOpen={(link) => peeks?.open({ kind: "fileLink", link })}
                            {...(active.happyCloud && props.onUserProfileOpen
                                ? {
                                      onPersonOpen: (userId: string) =>
                                          props.onUserProfileOpen?.(active.id, userId),
                                  }
                                : {})}
                            automatonReplyPending={reply.pending}
                            onAutomatonSend={reply.awaited}
                            instanceId={active.instanceId}
                            webOrigin={active.webOrigin}
                            {...(invalidMessageReport
                                ? { onInvalidMessageReport: invalidMessageReport }
                                : {})}
                            platform={props.platform}
                            {...(referenceSurfaces ? { referenceSurfaces } : {})}
                            {...(referenceHandbook ? { referenceHandbook } : {})}
                            {...(artifactsAvailable && session.artifacts
                                ? { artifacts: session.artifacts }
                                : {})}
                            chatId={location.sessionId}
                            clock={session.clock}
                            emptyContent={
                                <EmptyState
                                    description={t().app.view.askAutomaton({ name: automatonName })}
                                    icon="chat"
                                    size="panel"
                                    title={t().app.view.noMessagesYet}
                                />
                            }
                            groupId={location.groupId}
                            happyAgentOnline={activeHappyAgentOnline}
                            onChatSelect={(groupId, chatId) =>
                                props.onChatSelect(active.id, groupId, chatId)
                            }
                            onExternalLinkOpen={props.onExternalLinkOpen ?? openExternalLink}
                            {...(session.providerUsage
                                ? { providerUsage: session.providerUsage }
                                : {})}
                            {...(session.modelUses ? { modelUses: session.modelUses } : {})}
                            cloudUsage={session.cloudUsage?.()}
                            cloudProviders={session.cloudProviders?.()}
                            cloudChatAccountOf={session.cloudChatAccount}
                            surfaceName={automatonName}
                            {...(activeAvailability?.refusal === undefined
                                ? {}
                                : { unavailable: activeAvailability.refusal })}
                            viewerId={viewerId}
                            workspace={session.workspace}
                        />
                    )}
                    clock={session.clock}
                    workspace={session.workspace}
                    activities={session.activities?.()}
                    online={activeHappyAgentOnline}
                    onAgentOpen={(location) =>
                        props.onChatSelect(active.id, location.groupId, location.sessionId)
                    }
                />
            );
        }

        // The pipelines belong to the addressed Happy Cloud server. A server that
        // runs none says so, in case its address was reached some other way than
        // its sidebar row.
        if (props.pipelinesOpen && pipelinesAvailable && active?.session) {
            const session = active.session;
            const pipelines = session.pipelines?.();
            if (!pipelines)
                return (
                    <EmptyState
                        description={t().app.view.pipelinesUnsupported}
                        icon="pipeline"
                        size="panel"
                        title={t().app.view.noPipelinesHere}
                    />
                );
            const pipeline =
                props.pipelineId === undefined ? undefined : session.pipeline?.(props.pipelineId);
            const run =
                props.pipelineRunId === undefined
                    ? undefined
                    : session.pipelineRun?.(props.pipelineRunId);
            return (
                <HappyAgentPipelinesSurface
                    key={props.pipelineRunId ?? props.pipelineId}
                    clock={session.clock}
                    {...(session.pipelineNodeLog ? { nodeLog: session.pipelineNodeLog } : {})}
                    onPipelineOpen={(pipelineId) => props.onPipelineOpen?.(active.id, pipelineId)}
                    onRunOpen={(runId) => props.onPipelineRunOpen?.(active.id, runId)}
                    {...(session.pipelineRunPreload
                        ? { onRunIntent: session.pipelineRunPreload }
                        : {})}
                    {...(pipeline ? { pipeline } : {})}
                    {...(run ? { run } : {})}
                    pipelines={pipelines}
                    {...(session.team ? { team: session.team() } : {})}
                    workspace={session.workspace}
                />
            );
        }

        // The feed belongs to the addressed machine, like its artifacts. Its
        // header is the window's drag band. It is drawn by `feedViews`, which
        // keeps it while the reader is elsewhere.
        if (props.feedOpen && active?.session) {
            if (!active.session.feed)
                return (
                    <EmptyState
                        description={t().app.feed.unsupported}
                        icon="feed"
                        size="panel"
                        title={t().app.feed.unsupportedTitle}
                    />
                );
            return FEED_ROUTED;
        }

        // A Surface belongs to the addressed machine, like its artifacts. Its
        // header carries Leave or Join, so the header is the window's drag
        // band rather than an overlay on top of it.
        if (props.surfaceId !== undefined && active?.session?.surfaces) {
            const session = active.session;
            const workspace = session.workspace;
            return (
                <HappyAgentSurfaceContent
                    key={props.surfaceId}
                    {...(session.viewers ? { viewers: session.viewers } : {})}
                    {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                    {...(props.surfaceChat ? { chat: props.surfaceChat } : {})}
                    chatConversation={(chat, surfaceName) => (
                        <HappyAgentSurfaceChat
                            instanceId={active.instanceId}
                            webOrigin={active.webOrigin}
                            {...(invalidMessageReport
                                ? { onInvalidMessageReport: invalidMessageReport }
                                : {})}
                            platform={props.platform}
                            {...(referenceSurfaces ? { referenceSurfaces } : {})}
                            {...(referenceHandbook ? { referenceHandbook } : {})}
                            {...(artifactsAvailable && session.artifacts
                                ? { artifacts: session.artifacts }
                                : {})}
                            chatId={chat.chatId}
                            clock={session.clock}
                            groupId={chat.groupId}
                            happyAgentOnline={activeHappyAgentOnline}
                            onChatSelect={(groupId, chatId) =>
                                props.onChatSelect(active.id, groupId, chatId)
                            }
                            onExternalLinkOpen={props.onExternalLinkOpen ?? openExternalLink}
                            {...(session.providerUsage
                                ? { providerUsage: session.providerUsage }
                                : {})}
                            {...(session.modelUses ? { modelUses: session.modelUses } : {})}
                            cloudUsage={session.cloudUsage?.()}
                            cloudProviders={session.cloudProviders?.()}
                            cloudChatAccountOf={session.cloudChatAccount}
                            surfaceName={surfaceName}
                            {...(activeAvailability?.refusal === undefined
                                ? {}
                                : { unavailable: activeAvailability.refusal })}
                            viewerId={viewerId}
                            workspace={workspace}
                        />
                    )}
                    onChatShow={(location) =>
                        props.onSurfaceChatShow?.(
                            active.id,
                            props.surfaceId!,
                            location === undefined
                                ? undefined
                                : { groupId: location.groupId, chatId: location.sessionId },
                        )
                    }
                    onTargetOpen={surfaceTargetOpen}
                    clock={session.clock}
                    places={surfacePlacesOf(active)}
                    {...(activeAvailability?.refusal === undefined
                        ? {}
                        : { unavailable: activeAvailability.refusal })}
                    surfaceId={props.surfaceId as HappyAgentSurfaceId}
                    surfaces={active.session.surfaces}
                />
            );
        }

        // The inbox belongs to the addressed machine, so it is shown only while that
        // machine has stores to answer through.
        if (experimental.inbox && props.inboxOpen && active?.session?.inbox)
            return (
                <>
                    {desktop ? <WindowDragRegion /> : null}
                    <HappyAgentInboxSurface
                        onOpenSession={(happyAgentId, groupId, chatId) =>
                            props.onChatSelect(happyAgentId, groupId, chatId)
                        }
                        projects={active.projects}
                        happyAgentId={active.id}
                        happyAgentOnline={activeHappyAgentOnline}
                        snapshot={inbox}
                        store={active.session.inbox}
                        {...(activeAvailability?.refusal === undefined
                            ? {}
                            : { unavailable: activeAvailability.refusal })}
                    />
                </>
            );

        if (active?.session)
            return (
                <HappyAgentWorkspaceSurface
                    place={workspacePlace}
                    // Every draft thread is a New Tab. A server without messaging
                    // offers its Channel and DM as unavailable, so the page keeps
                    // its shape.
                    {...(active.session.workspace
                        ? {
                              newTab: {
                                  messaging:
                                      active.session.messaging?.() ?? happyMessagingStoreNoop,
                                  messagingChannel: (channelId: HappyMessagingChannelId) =>
                                      active.session?.messagingChannel?.(channelId),
                                  onChannelOpen: (channelId: HappyMessagingChannelId) =>
                                      props.onMessagingChannelOpen?.(active.id, channelId),
                                  ...(props.onSpacesOpen
                                      ? { onSpacesOpen: () => props.onSpacesOpen?.(active.id) }
                                      : {}),
                                  ...(props.onSettingsSectionOpen
                                      ? {
                                            onPluginsOpen: () =>
                                                props.onSettingsSectionOpen?.("plugins"),
                                        }
                                      : {}),
                                  ...(props.onAutomationsOpen
                                      ? {
                                            onAutomationsOpen: () =>
                                                props.onAutomationsOpen?.(active.id),
                                        }
                                      : {}),
                                  // The same three places the sidebar's first group
                                  // opens, offered where it offers them.
                                  ...(props.onWidgetsOpen && widgetsAvailable
                                      ? { onWidgetsOpen: () => props.onWidgetsOpen?.(active.id) }
                                      : {}),
                                  ...(props.onArtifactsOpen && artifactsAvailable
                                      ? { onArtifactsOpen: () => props.onArtifactsOpen?.() }
                                      : {}),
                                  ...(props.onFeedOpen
                                      ? { onActivityOpen: () => props.onFeedOpen?.() }
                                      : {}),
                                  // The window's own pages: each joins the recents as it opens.
                                  ...(props.onHandbookOpen && sidebarPlaces.handbook
                                      ? { onHandbookOpen: () => handbookOpen() }
                                      : {}),
                                  ...(props.onMemoryOpen && sidebarPlaces.memory
                                      ? {
                                            onMemoryOpen: () => {
                                                sidebarLayoutOpened(MEMORY_ITEM);
                                                props.onMemoryOpen?.(active.id);
                                            },
                                        }
                                      : {}),
                                  ...(props.onFilesOpen && sidebarPlaces.files
                                      ? {
                                            onFilesOpen: () => {
                                                sidebarLayoutOpened(FILES_ITEM);
                                                props.onFilesOpen?.(active.id);
                                            },
                                        }
                                      : {}),
                              },
                          }
                        : {})}
                    instanceId={active.instanceId}
                    webOrigin={active.webOrigin}
                    {...(invalidMessageReport
                        ? { onInvalidMessageReport: invalidMessageReport }
                        : {})}
                    {...(active.session.viewers ? { viewers: active.session.viewers } : {})}
                    {...(active.session.checkouts ? { checkoutsOf: active.session.checkouts } : {})}
                    {...(active.session.taskCheckouts
                        ? { taskCheckoutsOf: active.session.taskCheckouts }
                        : {})}
                    settingsDialogs={activitySettingsDialogsOf(
                        active.session,
                        props.onPluginOpen,
                        props.onSettingsSectionOpen,
                    )}
                    {...(active.session.activities?.()
                        ? { activities: active.session.activities() }
                        : {})}
                    {...(active.session.previews?.()
                        ? { previews: active.session.previews() }
                        : {})}
                    onActivityAgentOpen={(agentId) => activityAgentOpen(active, agentId)}
                    {...(active.taskRepositories
                        ? { taskRepositories: active.taskRepositories }
                        : {})}
                    restarting={
                        active.session.connection.get().drain?.intent === "restart" ||
                        (active.id === updateHost?.id &&
                            restart !== undefined &&
                            restart.kind !== "failed")
                    }
                    {...(active.workspacesUnavailable ? { workspacesUnavailable: true } : {})}
                    {...(referenceSurfaces ? { referenceSurfaces } : {})}
                    {...(referenceHandbook ? { referenceHandbook } : {})}
                    {...(active.happyCloud && props.onUserProfileOpen
                        ? {
                              onPersonOpen: (userId: string) =>
                                  props.onUserProfileOpen?.(active.id, userId),
                          }
                        : {})}
                    availability={
                        activeAvailability ??
                        happyAgentAvailabilityProject(active.session.connection.get(), true, {
                            status: active.status,
                            ...(active.message === undefined ? {} : { message: active.message }),
                        })
                    }
                    appearance={props.appearance}
                    browserContent={props.browserContent}
                    browserConnectionId={active.remoteId ?? null}
                    htmlPreview={props.htmlPreview}
                    mediaWindow={props.mediaWindow}
                    chatId={props.chatId}
                    clock={active.session.clock}
                    groupId={props.groupId}
                    key={active.id}
                    onChatSelect={(groupId, chatId, replace) => {
                        props.onChatSelect(active.id, groupId, chatId, replace);
                    }}
                    {...(props.chatWindow
                        ? { chatWindow: props.chatWindow }
                        : {
                              onSidebarReveal: (groupId: string, chatId: string) =>
                                  sidebarReveal(active, groupId, chatId),
                          })}
                    {...(props.onChatWindowOpen
                        ? {
                              onChatWindowOpen: (groupId: string, chatId: string) =>
                                  props.onChatWindowOpen?.({
                                      kind: "chat",
                                      happyAgentId: active.id,
                                      groupId,
                                      chatId,
                                  }),
                          }
                        : {})}
                    onChatClose={(groupId, chatId, fallbackChatId) => {
                        return (
                            props.onChatClose?.(active.id, groupId, chatId, fallbackChatId) ?? false
                        );
                    }}
                    onFileClose={(groupId, path) => props.onFileClose(active.id, groupId, path)}
                    onFileSelect={(groupId, chatId, path, kind, replace) =>
                        props.onFileSelect(active.id, groupId, chatId, path, kind, replace)
                    }
                    onExternalLinkOpen={props.onExternalLinkOpen ?? openExternalLink}
                    {...(props.onBrowserSettingsOpen
                        ? { onBrowserSettingsOpen: props.onBrowserSettingsOpen }
                        : {})}
                    linkOpenDefault={settings.linkOpenPlacement}
                    platform={props.platform}
                    projects={active.projects}
                    happyAgentOnline={activeHappyAgentOnline}
                    providerUsage={active.session.providerUsage}
                    modelUses={active.session.modelUses}
                    cloudUsage={active.session.cloudUsage?.()}
                    cloudProviders={active.session.cloudProviders?.()}
                    {...(active.session.homeCards?.()
                        ? { homeCards: active.session.homeCards() }
                        : {})}
                    cloudChatAccountOf={active.session.cloudChatAccount}
                    titleShimmerEnabled={titleShimmerEnabled}
                    viewerId={viewerId}
                    {...(voiceFocus?.target.connectionId === active.id &&
                    "sessionId" in voiceFocus.target
                        ? { voiceFocusSessionId: voiceFocus.target.sessionId }
                        : {})}
                    workspace={active.session.workspace}
                    {...(changeTiersStore === undefined ? {} : { changeTiers: changeTiersStore })}
                    {...(artifactsAvailable && active.session.artifacts
                        ? {
                              artifacts: active.session.artifacts,
                              ...(props.artifactPage ? { artifactPage: props.artifactPage } : {}),
                              onArtifactOpen: (artifactId: string) =>
                                  artifactOpen?.(active.id, artifactId),
                          }
                        : {})}
                />
            );
        // The host Happy Agent has no live stores yet — it is still connecting, or it could
        // not be reached. The sidebar stays so the window keeps its shape while
        // that resolves; anything the reader can do about it is a settings act,
        // which is where the control points.
        return (
            <>
                {desktop ? <WindowDragRegion /> : null}
                <EmptyState
                    action={{
                        label: t().app.palette.openSettings,
                        icon: "settings",
                        onClick: props.onSettingsOpen,
                    }}
                    description={
                        active
                            ? (active.message ??
                              (active.status === "connecting"
                                  ? t().app.network.connectingTo({ name: active.label })
                                  : t().app.view.disconnectedNamed({ name: active.label })))
                            : t().app.view.waitingForAgent
                    }
                    icon={active?.status === "error" ? "shield" : "link"}
                    size="panel"
                    title={active ? active.label : t().app.view.noMachine}
                />
            </>
        );
    };

    /*
     * Activity is kept mounted out of sight while the reader opens what an
     * entry is about, as a chat is kept while another is open: going back
     * shows the very rows they left, at their sizes and scroll position, with
     * whatever arrived meanwhile already in place, rather than building the
     * list anew. Only the addressed machine's Activity is kept.
     */
    const activityAgentOpen = (happyAgent: AppHappyAgentEntry, agentId: string): void => {
        const destination = activityAgentDestination(happyAgent, agentId);
        if (destination) props.onChatSelect(happyAgent.id, destination.groupId, destination.chatId);
    };
    const feedViews = (routed: boolean): ReactNode => {
        const session = active?.session;
        if (!active || !session?.feed) return null;
        const id = `feed:${active.id}`;
        if (!routed) return <RetainedViews views={[{ id }]} />;
        const activities = session.activities?.();
        const activityInbox = session.activityInbox?.();
        const activityPeople = session.artifacts?.people();
        // An activity card opens links and copies text; it sends no messages from here.
        const activityActions = genUiInlineHostCreate({
            linkOpen: (url) =>
                isHappyUrl(url)
                    ? props.onHappyLinkOpen?.(url)
                    : (props.onExternalLinkOpen ?? openExternalLink)(url),
        });
        return (
            <RetainedViews
                activeId={id}
                views={[
                    {
                        id,
                        content: (
                            <HappyAgentFeedSurface
                                {...(activities ? { activities } : {})}
                                {...(activityInbox
                                    ? {
                                          inbox: activityInbox,
                                          ...(activityPeople ? { people: activityPeople } : {}),
                                          inboxPlace: (conversation: HappyInboxConversation) => {
                                              if (conversation.kind === "channel") {
                                                  const entry = messagingEntries.find(
                                                      ({ channel }) =>
                                                          channel.id === conversation.channelId,
                                                  );
                                                  return entry === undefined
                                                      ? undefined
                                                      : happyMessagingChannelTitle(
                                                            entry.channel,
                                                            messaging.people,
                                                            messaging.viewerId,
                                                        );
                                              }
                                              return (
                                                  active.bots.find(
                                                      (bot) => bot.id === conversation.botId,
                                                  )?.name ??
                                                  active.tasks?.find(
                                                      (task) => task.id === conversation.taskId,
                                                  )?.name
                                              );
                                          },
                                          onInboxOpen: (entry: HappyInboxEntry) => {
                                              const conversation = entry.conversation;
                                              if (conversation === null || entry.messageId === null)
                                                  return;
                                              props.onHappyLinkOpen?.(
                                                  happyMessageLinkFormat(
                                                      conversation.kind === "agent"
                                                          ? {
                                                                kind: "agent",
                                                                agentId: conversation.agentId,
                                                                messageId: entry.messageId,
                                                            }
                                                          : {
                                                                kind: "channel",
                                                                channelId: conversation.channelId,
                                                                messageId: entry.messageId,
                                                            },
                                                  ),
                                              );
                                          },
                                      }
                                    : {})}
                                activityActions={activityActions}
                                clock={session.clock}
                                feed={session.feed}
                                onAgentOpen={(agentId) => activityAgentOpen(active, agentId)}
                                onSubjectOpen={(subject) => {
                                    switch (subject.type) {
                                        case "artifact":
                                            artifactOpen?.(active.id, subject.id);
                                            return;
                                        case "surface":
                                            props.onSurfaceOpen?.(active.id, subject.id);
                                            return;
                                        case "bot": {
                                            const bot = active.bots.find(
                                                (entry) => entry.id === subject.id,
                                            );
                                            if (!bot) return;
                                            // A bot the reader hid is put back in the sidebar.
                                            if (
                                                happyAgentBotAttention(
                                                    attention,
                                                    active.id,
                                                    bot.id,
                                                ) === "hidden"
                                            )
                                                attentionStore.botHiddenUpdate(
                                                    active.id,
                                                    bot.id,
                                                    false,
                                                );
                                            props.onChatSelect(
                                                active.id,
                                                bot.workspaceId,
                                                bot.conversation.id,
                                            );
                                            return;
                                        }
                                        case "task":
                                            taskOpen(subject.id as HappyAgentTaskId);
                                            return;
                                    }
                                }}
                                artifactTitles={
                                    session.artifacts?.titles() ?? artifactTitlesStoreNoop
                                }
                                surfaces={surfaceCatalog.surfaces}
                                workspace={session.workspace}
                                {...(activeAvailability?.refusal === undefined
                                    ? {}
                                    : { unavailable: activeAvailability.refusal })}
                            />
                        ),
                    },
                ]}
            />
        );
    };
    /** What the window is called while it shows one conversation alone. */
    const chatWindowTitle = ((): string | undefined => {
        if (!props.chatWindow) return undefined;
        if (props.messagingChannelId !== undefined) {
            const entry = messagingEntryOf(messagingRowId(props.messagingChannelId));
            return entry
                ? happyMessagingChannelTitle(entry.channel, messaging.people, messaging.viewerId)
                : "";
        }
        const group = openGroupFind(
            active?.projects ?? [],
            active?.bots ?? [],
            active === undefined ? [] : tasksShown(active),
            [],
            props.groupId,
            props.chatId,
        );
        if (group === undefined || group.singleConversationId !== undefined)
            return group?.name ?? "";
        return (
            group.conversations.find((summary) => summary.id === props.chatId)?.title ?? group.name
        );
    })();
    const routed = routeContent();
    const feedRouted = routed === FEED_ROUTED;

    // A Happy link copied out of the window is its share link, which names the
    // server it is on, so it opens there and nowhere else; a server with no
    // instance has no such link. Anything else is copied as it is.
    const linkHome: LinkHome = { instanceId: active?.instanceId, webOrigin: active?.webOrigin };
    const linkCopy = (href: string): string | undefined =>
        isHappyUrl(href) ? shareLink(linkHome, href) : href;
    // A message's settings link opens that page here, and only navigates;
    // the import page is Providers with its import dialog showing.
    const onSettingsSectionOpen = props.onSettingsSectionOpen;
    const settingsLinks: MessageSettingsLinks | undefined = onSettingsSectionOpen
        ? {
              has: (page) => happyAgentSettingsSectionOf(page) !== undefined,
              open: (page) => {
                  const section = happyAgentSettingsSectionOf(page);
                  if (section === undefined) return;
                  // Settings are the main window's, the part of a page a link names included.
                  if (props.chatWindow) {
                      props.onHappyLinkOpen?.(`happy://settings/${page}`);
                      return;
                  }
                  const computerId = happyAgentComputerMonitorLinkParse(page);
                  if (computerId !== undefined && props.onComputerMonitorOpen) {
                      props.onComputerMonitorOpen(computerId);
                      return;
                  }
                  onSettingsSectionOpen(section);
                  happyAgentSettingsPageOpen(active?.session, page);
              },
          }
        : undefined;
    const accountsManage =
        active?.happyCloud && onSettingsSectionOpen
            ? () => onSettingsSectionOpen("providers")
            : undefined;
    const thisComputer = active?.happyCloud ? active.session?.thisComputer?.() : undefined;
    // A `plugin` button and the secret forms are offered only where the
    // machine's health says it serves them, known from when it connected.
    const genUiActions = active?.session?.genUiActions?.();
    const linkPreviewsStore = active?.session?.linkPreviews?.();
    const linkPreviews: LinkPreviewsHost | undefined = linkPreviewsStore
        ? { store: linkPreviewsStore, imageSource: active?.session?.linkPreviewImage }
        : undefined;
    const genUiActionResults = active?.session?.genUiActionResults?.();
    const genUiForms = active?.session?.genUiForms?.();
    const automatonGenUiForms = active?.session?.automatonGenUiForms?.();
    const onHappyLinkOpen = props.onHappyLinkOpen;
    // A `team_computers` explanation asks this person's own Chief of Staff for a team computer.
    const chiefOfStaffWorkspace = active?.session?.workspace;
    const genUiMachine: GenUiMachineHost = active
        ? {
              ...(settingsLinks ? { settingsLinks } : {}),
              ...(onHappyLinkOpen ? { happyLinkOpen: (url: string) => onHappyLinkOpen(url) } : {}),
              ...(genUiActions?.backend === "cluster" && genUiActions.inlineCardsSupported()
                  ? { inlineCards: true }
                  : {}),
              ...(genUiActions?.backend === "cluster" && genUiActions.computeApprovalsSupported()
                  ? { computeApprovalCards: true }
                  : {}),
              ...(active.happyCloud && chiefOfStaffWorkspace
                  ? {
                        teamComputers: {
                            ask: () =>
                                chiefOfStaffWorkspace.chiefOfStaffDraftAppend({
                                    kind: "teamComputerSetup",
                                }),
                            ...(active.chiefOfStaffName === undefined
                                ? {}
                                : { chiefOfStaffName: active.chiefOfStaffName }),
                        },
                    }
                  : {}),
              ...(props.onPluginOpen && active.session?.plugins?.()
                  ? {
                        pluginOpen: (pluginId: string) => props.onPluginOpen?.(pluginId),
                    }
                  : {}),
              ...(genUiActionResults ? { results: genUiActionResults } : {}),
              ...(genUiForms ? { forms: genUiForms } : {}),
              ...(automatonGenUiForms ? { automatonForms: automatonGenUiForms } : {}),
              ...(formRequests ? { formRequests } : {}),
              ...(genUiActions ? genUiSecretHostsCreate(genUiActions) : {}),
          }
        : {};
    const artifactEditor: ArtifactEditorHost | undefined = active?.session
        ? {
              clock: active.session.clock,
              user: documentUserOf(surfaceCatalog),
              ...(active.session.viewers ? { viewers: active.session.viewers } : {}),
              linkOpen: (url: string) => {
                  if (isHappyUrl(url)) props.onHappyLinkOpen?.(url);
                  else (props.onExternalLinkOpen ?? openExternalLink)(url);
              },
          }
        : undefined;
    // A new tab's search is the window's own: the palette, opened on what was typed.
    const windowSearch = (query: string) => {
        commandPaletteStore.paletteOpen();
        commandPaletteStore.queryUpdate(query);
        active?.session?.search?.queryUpdate(query);
    };
    // A face or a name anywhere in the window opens the person's profile page;
    // a surface with a side pane opens them there instead.
    const personOpenPage =
        active?.happyCloud && props.onUserProfileOpen
            ? (userId: string) => props.onUserProfileOpen?.(active.id, userId)
            : undefined;
    return (
        <PersonOpenContext value={personOpenPage}>
            <HappyAgentVersionProvider lastKnownVersion={active?.version}>
                <GenUiMachineContext value={genUiMachine}>
                    <AppWidgetsContext value={widgetsHost}>
                        {widgetDeleteConfirm && widgetsStore ? (
                            // Asked in place, light: a press anywhere else puts it away.
                            <ModalOverlay
                                backdrop="clear"
                                onDismiss={widgetsStore.widgetDeleteConfirmClose}
                            >
                                <ConfirmPopover
                                    confirmLabel={t().app.widgetsHost.deleteWidget}
                                    message={t().surfaces.widgets.deleteMessage}
                                    onCancel={widgetsStore.widgetDeleteConfirmClose}
                                    onConfirm={() =>
                                        widgetsStore.widgetDelete(widgetDeleteConfirm.id)
                                    }
                                    title={t().surfaces.widgets.deleteTitle({
                                        name: widgetDeleteConfirm.name,
                                    })}
                                    tone="danger"
                                />
                            </ModalOverlay>
                        ) : null}
                        <LinkPreviewsContext value={linkPreviews}>
                            <ArtifactEditorContext value={artifactEditor}>
                                <MessageSettingsLinksContext.Provider value={settingsLinks}>
                                    <AccountsManageContext value={accountsManage}>
                                        <LinkCopyContext.Provider value={linkCopy}>
                                            <SpaceOpenContext
                                                value={
                                                    spaceSurface && spaceOpen
                                                        ? {
                                                              surface: spaceSurface,
                                                              openInChat: spaceOpen,
                                                          }
                                                        : undefined
                                                }
                                            >
                                                <WindowSearchContext value={windowSearch}>
                                                    {/* Window chrome has one lifetime. Happy Agent workspaces keep their own
                keyed lifetimes inside its content region, so changing machines
                resets machine-owned UI without rebuilding this sidebar's DOM,
                focus, width, collapsed state, or scroll position. */}
                                                    {/* The window's own name, as the system shows it. */}
                                                    {chatWindowTitle ? (
                                                        <title>{chatWindowTitle}</title>
                                                    ) : null}
                                                    <AppShell
                                                        sidebarCollapsible={!props.chatWindow}
                                                        {...(chatWindowTitle === undefined
                                                            ? {}
                                                            : { windowTitle: chatWindowTitle })}
                                                        {...(props.sidebarVisibility
                                                            ? {
                                                                  sidebarCollapsed:
                                                                      sidebarVisibility.hidden,
                                                                  onSidebarCollapsedChange:
                                                                      sidebarVisibilityStore.sidebarHiddenUpdate,
                                                                  sidebarDefaultWidth:
                                                                      sidebarVisibility.width,
                                                                  onSidebarWidthChange:
                                                                      sidebarVisibilityStore.sidebarWidthUpdate,
                                                              }
                                                            : {})}
                                                        sidebarShortcut
                                                        findShortcut
                                                        windowControls={desktop}
                                                        windowFullScreen={windowState.fullScreen}
                                                        windowTrafficLights={
                                                            windowState.trafficLights
                                                        }
                                                        connectionRail={windowState.connectionRail}
                                                        {...(props.navigationHistory
                                                            ? {
                                                                  navigationHistory:
                                                                      props.navigationHistory,
                                                              }
                                                            : {})}
                                                        sidebar={
                                                            props.chatWindow ? undefined : sidebar
                                                        }
                                                        // One band holds the sidebar toggle and the tabs; the
                                                        // surface header is gone.
                                                        navigationChrome="integrated"
                                                        sidebarCollapsedLayout="overlay"
                                                        {...(taskCreateTarget !== undefined
                                                            ? {
                                                                  sidebarCollapsedAction: {
                                                                      label: t().app.newTabFlow
                                                                          .title,
                                                                      shortcut:
                                                                          APP_SHORTCUTS.taskCreate,
                                                                      onClick: () =>
                                                                          props.onTaskCreateOpen?.(
                                                                              taskCreateTarget,
                                                                          ),
                                                                  },
                                                              }
                                                            : {})}
                                                        // The open sidebar's New Tab row is the one Create on
                                                        // screen; the header offers it only while the sidebar hides.
                                                        sidebarOwnsCreate={
                                                            sidebarTaskCreateHappyAgent !==
                                                            undefined
                                                        }
                                                    >
                                                        {/* A view that fails to render takes down only the content
                pane: the sidebar stays usable, and the reader can render it
                again or start this server over. A failure anywhere else in
                the server's window is the router's error page, which fills
                the window beside the rail. */}
                                                        <RenderErrorBoundary
                                                            fallback={(error, retry) => (
                                                                <ViewErrorFallback
                                                                    data-testid="happy-agent-view-failed"
                                                                    error={error}
                                                                    onRetry={retry}
                                                                    {...(props.happyAgents
                                                                        .happyAgentReset
                                                                        ? {
                                                                              onReset: () => {
                                                                                  props.happyAgents.happyAgentReset?.(
                                                                                      props.happyAgentId,
                                                                                  );
                                                                                  retry();
                                                                              },
                                                                          }
                                                                        : {})}
                                                                    windowDragRegion={desktop}
                                                                />
                                                            )}
                                                            resetKey={[
                                                                props.happyAgentId,
                                                                props.groupId,
                                                                props.chatId,
                                                                props.surfaceId,
                                                                props.messagingChannelId,
                                                                props.artifactId,
                                                                props.pipelineId,
                                                                props.pipelineRunId,
                                                                props.userProfileId,
                                                                props.inboxOpen,
                                                                props.feedOpen,
                                                                props.artifactsOpen,
                                                                props.spacesOpen,
                                                                props.spaceId,
                                                                props.spacePreview,
                                                                props.pipelinesOpen,
                                                                props.automationsOpen,
                                                                props.widgetsOpen,
                                                                props.botCreateOpen,
                                                                props.taskCreateOpen,
                                                                props.bugReportCreateOpen,
                                                                props.blueprintOpen,
                                                            ].join("\u0000")}
                                                        >
                                                            <ThisComputerContext
                                                                value={thisComputer}
                                                            >
                                                                {feedViews(feedRouted)}
                                                                {feedRouted ? null : routed}
                                                            </ThisComputerContext>
                                                        </RenderErrorBoundary>
                                                    </AppShell>
                                                    {/* Command-K belongs to the window rather than to a workspace: it is
                offered on every route, including the ones no machine is behind.
                It only opens. The dispatcher stands down while any dialog is
                showing, so the palette's own key closes it from inside the card
                and the two never fight over one chord.

                A host that keeps no palette binds nothing: swallowing the chord
                to do nothing with it is worse than leaving it to whatever else
                the reader has bound Command-K to. */}
                                                    {props.commandPalette &&
                                                    !sidebarSearchField?.shortcut ? (
                                                        <WindowShortcuts
                                                            actions={[
                                                                {
                                                                    run: () =>
                                                                        commandPaletteStore.paletteOpen(),
                                                                    shortcut:
                                                                        APP_SHORTCUTS.paletteOpen,
                                                                },
                                                            ]}
                                                        />
                                                    ) : null}
                                                    {/* A workspace closes its own tabs, and with the last the
                window; nothing else here answers Cmd-W. */}
                                                    {props.chatWindow &&
                                                    (props.messagingChannelId !== undefined ||
                                                        !active?.session) ? (
                                                        <WindowShortcuts
                                                            actions={[
                                                                {
                                                                    run: props.chatWindow.close,
                                                                    shortcut:
                                                                        APP_SHORTCUTS.tabClose,
                                                                },
                                                            ]}
                                                        />
                                                    ) : null}
                                                    <WindowShortcuts
                                                        actions={[
                                                            {
                                                                run: props.onSettingsOpen,
                                                                shortcut:
                                                                    APP_SHORTCUTS.settingsOpen,
                                                            },
                                                        ]}
                                                    />
                                                    {/* Cmd-N belongs to the window too: a task is made from wherever
                the reader is, as the New task row under Search makes one. Bound only
                while the machine on screen can make one, so an older Happy
                Agent leaves the chord to do nothing at all. */}
                                                    {taskCreateTarget !== undefined ? (
                                                        <WindowShortcuts
                                                            actions={[
                                                                {
                                                                    run: () =>
                                                                        props.onTaskCreateOpen?.(
                                                                            taskCreateTarget,
                                                                        ),
                                                                    shortcut:
                                                                        APP_SHORTCUTS.taskCreate,
                                                                },
                                                            ]}
                                                        />
                                                    ) : null}
                                                    {/* The window's own dialogs, mounted once beside whatever screen is
                showing rather than inside one of them. Naming a row belongs to
                the sidebar, and Create belongs to the window: both are reached
                from chrome that is on every route, so a cog or a Create that
                answered on the workspace and did nothing on the inbox would not
                be a control. Being outside the screen is also what lets a task
                being written survive the route notifications underneath it. */}
                                                    {active?.session?.workspace ? (
                                                        <HappyAgentWindowDialogs
                                                            projects={active.projects}
                                                            happyAgentOnline={
                                                                activeHappyAgentOnline
                                                            }
                                                            onTaskOpen={(task) => {
                                                                active.session?.workspace.taskBrowseClose();
                                                                props.onChatSelect(
                                                                    active.id,
                                                                    task.workspaceId,
                                                                    task.conversation.id,
                                                                );
                                                            }}
                                                            workspace={active.session.workspace}
                                                            {...(activeAvailability?.refusal ===
                                                            undefined
                                                                ? {}
                                                                : {
                                                                      unavailable:
                                                                          activeAvailability.refusal,
                                                                  })}
                                                        />
                                                    ) : null}
                                                    {/* Making a Surface is the sidebar's, so it belongs to the window
                like the dialogs above, on whatever route is showing. */}
                                                    {active && messaging.dialog ? (
                                                        <HappyMessagingDialogs
                                                            store={messagingStore}
                                                            snapshot={messaging}
                                                            onOpen={messagingChannelOpen}
                                                        />
                                                    ) : null}
                                                    {active &&
                                                    surfaceCatalog.create.phase === "open" ? (
                                                        <HappyAgentSurfaceCreateDialog
                                                            kind={surfaceCatalog.create.kind}
                                                            onClose={
                                                                surfaceCatalogStore.createClose
                                                            }
                                                            onSubmit={(input) => {
                                                                if (
                                                                    surfaceCatalog.create.phase !==
                                                                    "open"
                                                                )
                                                                    return;
                                                                // The Surface exists the moment it is asked for, so it is
                                                                // opened at once; the Happy Agent hears in the background.
                                                                const surfaceId =
                                                                    surfaceCatalogStore.surfaceCreate(
                                                                        {
                                                                            kind: surfaceCatalog
                                                                                .create.kind,
                                                                            ...input,
                                                                        },
                                                                    );
                                                                if (surfaceId === undefined) return;
                                                                props.onSurfaceOpen?.(
                                                                    active.id,
                                                                    surfaceId,
                                                                );
                                                            }}
                                                        />
                                                    ) : null}
                                                    {/* The palette is mounted only while it is open and for the moment
                it takes to leave, so nothing in the window pays for a surface
                nobody has asked for, and its own subscriptions — the workspace
                above all — start and end with it. Like every ModalOverlay, its
                dim covers the whole window, the connection rail included. */}
                                                    {/* One Share dialog for the window, whichever row, header or menu opened it. */}
                                                    {sidebarShares ? (
                                                        <HappyAgentShareSurface
                                                            shares={sidebarShares}
                                                            team={sidebarTeam ?? { members: [] }}
                                                        />
                                                    ) : null}
                                                    <ModalOverlayPresence open={commandPaletteOpen}>
                                                        {active?.session?.workspace ? (
                                                            <HappyAgentCommandPaletteSurface
                                                                {...paletteSubject}
                                                                workspace={active.session.workspace}
                                                                {...paletteActions}
                                                            />
                                                        ) : (
                                                            <HappyAgentCommandPalette
                                                                {...paletteSubject}
                                                                {...paletteActions}
                                                                facts={PALETTE_WORKSPACE_ABSENT}
                                                            />
                                                        )}
                                                    </ModalOverlayPresence>
                                                </WindowSearchContext>
                                            </SpaceOpenContext>
                                        </LinkCopyContext.Provider>
                                    </AccountsManageContext>
                                </MessageSettingsLinksContext.Provider>
                            </ArtifactEditorContext>
                        </LinkPreviewsContext>
                    </AppWidgetsContext>
                </GenUiMachineContext>
            </HappyAgentVersionProvider>
        </PersonOpenContext>
    );
}

/**
 * The machine on screen, where the reader is standing, and what the palette
 * can do from there.
 */
interface HappyAgentPaletteSubject {
    /** The machine's clock, which tells how long ago each visited row was visited. */
    clock?: HappyAgentClockStore;
    happyCloud: boolean;
    happyAgentId: string;
    projects: readonly HappyAgentProjectGroup[];
    bots: readonly HappyAgentBot[];
    tasks: readonly HappyAgentTask[];
    groupId?: string;
    chatId?: string;
    /** Whether the machine can be asked to do anything at this moment. */
    online: boolean;
    /** The project a new workspace would be made in, when there is one. */
    workspaceCreateProjectId?: HappyAgentProjectId;
    /** Whether a new task can be made on this machine right now. */
    taskCreateAvailable: boolean;
    updateReady?: { readonly action: "refresh" | "restart"; readonly version?: string };
    workspace?: HappyAgentWorkspaceStore;
    /** The machine's Surfaces, which a typed query searches by name and by open todo. */
    surfaceCatalog?: HappyAgentSurfaceCatalogStore;
    messaging?: HappyMessagingSnapshot;
    onMessagingChannelOpen?(
        channelId: HappyMessagingChannelId,
        messageId?: import("happy-desktop-state").HappyMessagingMessageId,
    ): void;
    /**
     * The palette's own reading of the machine's artifacts. It reads only while
     * the palette is open, so a closed palette costs the connection nothing.
     */
    artifacts?: HappyAgentArtifactCatalogStore;
    /** The live titles of artifacts by id, which name the artifacts the reader visited. */
    artifactTitles?: HappyAgentArtifactTitlesStore;
    /**
     * The machine's own search, asked as the query is typed and fused
     * with what the palette finds itself. Absent, the palette's answer stands alone.
     */
    search?: HappyAgentSearchStore;
    /** The window's own fold of its left side, when it keeps one. */
    sidebar?: { readonly hidden: boolean };
    /** What the sidebar on screen lists at its top level. */
    sidebarListing: CommandPaletteContext["sidebarListing"];
    /** Whether a found message opens its conversation at it (`capabilities.messageWindow`). */
    messageReveal?: boolean;
    /** Opens a bot the reader has never talked to, making their conversation with it. */
    onBotOpen?(botId: string): void;
    /** The machine's automata as its list holds them, which a typed query finds by name. */
    automata?: readonly import("happy-desktop-state").HappyAgentAutomaton[];
    /** The Happy Spaces this window opened, which a typed query finds by title. */
    spaces?: import("happy-desktop-state").SpaceNavigation;
}

/** The window acts the palette can commit to. */
interface HappyAgentPaletteActions {
    appearance: AppearanceStore;
    attention: HappyAgentAttentionStore;
    experiments: ExperimentsStore;
    settings: HappyAgentSettingsStore;
    sidebarVisibility: HappyAgentSidebarVisibilityStore;
    titleShimmer: TitleShimmerStore;
    store: CommandPaletteStore;
    happyAgentOnline: () => boolean;
    onChatSelect(happyAgentId: string, groupId: string | undefined, chatId?: string): void;
    onFileSelect(
        happyAgentId: string,
        groupId: string,
        chatId: string | undefined,
        path: string,
        kind: HappyAgentFileTabKind,
    ): void;
    onSettingsOpen(): void;
    onSettingsSectionOpen?(section: string): void;
    onUpdateApply?(): void;
    onTaskCreateOpen?(happyAgentId: string): void;
    onSurfaceOpen?(happyAgentId: string, surfaceId: string): void;
    onArtifactOpen?(happyAgentId: string, artifactId: string): void;
    onSpaceOpen?(happyAgentId: string, spaceId: string, preview: boolean): void;
    /** Opens a vault on one of its folders or files. */
    onVaultItemOpen?(happyAgentId: string, surfaceId: string, itemId: string): void;
    onUserProfileOpen?(happyAgentId: string, userId: string): void;
    /** Opens a `happy://` link as the same link in a message would. */
    onHappyLinkOpen?(url: string): void;
    onAutomatonOpen?(happyAgentId: string, automatonId: string): void;
}

/**
 * The part of the offer only the open workspace can answer: which sessions it
 * has closed, what its strip currently holds, whether it can take another chat,
 * and which session each of its groups would resume.
 */
interface HappyAgentPaletteFacts {
    readonly archivedSessions: readonly HappyAgentSessionSummary[];
    readonly tabs: readonly CommandPaletteTab[];
    readonly sessionCreateAvailable: boolean;
    readonly groupResume?: ReadonlyMap<HappyAgentGroupId, HappyAgentSessionId>;
    /** The open workspace's secondary pane, when it has one to show. */
    readonly panel?: { readonly open: boolean };
    /** Every task the machine lists, joined or not, archived or not. */
    readonly taskDirectory?: readonly HappyAgentTask[];
    /** The chats, files and artifacts this window opened, most recently first. */
    readonly visits: readonly HappyAgentRecentTabMemory[];
}

/**
 * What a window with no workspace behind it can say. It offers no chats it
 * would not be able to open and no creation it could not perform, which leaves
 * the palette its workspaces, its settings, and the way into them.
 */
const PALETTE_WORKSPACE_ABSENT: HappyAgentPaletteFacts = {
    archivedSessions: [],
    sessionCreateAvailable: false,
    tabs: [],
    visits: [],
};

/** The open workspace's strip, sessions and files together in the reader's order. */
function paletteTabs(
    workspace: HappyAgentWorkspaceSnapshot,
    openGroup: OpenGroup | undefined,
): CommandPaletteTab[] {
    if (!openGroup) return [];
    return tabsOrdered<CommandPaletteTab>(
        [
            ...openGroup.conversations.map((summary) => ({
                kind: "session" as const,
                id: summary.id,
                title: summary.title,
            })),
            ...workspace.fileTabs
                .filter((tab) => tab.groupId === openGroup.id && tab.placement === "main")
                .map((tab) => ({
                    kind: "file" as const,
                    id: tab.id,
                    path: tab.path,
                    fileKind: tab.kind,
                    icon: fileTabIcon(tab.path, tab.kind),
                })),
        ],
        workspace.tabOrder,
    );
}

/**
 * The workspace's answer, read once for whichever palette surface is showing.
 *
 * Whether another chat may be started here is the workspace's own rule, taken
 * from the same three facts the workspace surface's own control reads, so the
 * palette never offers a New chat that screen would have greyed out.
 */
function paletteFacts(
    workspace: HappyAgentWorkspaceSnapshot,
    panel: HappyAgentPanelSnapshot,
    groupId: string | undefined,
    online: boolean,
): HappyAgentPaletteFacts {
    const rows = workspace.list.projects.type === "ready" ? workspace.list.projects.value : [];
    const openGroup = openGroupFind(
        rows,
        workspace.list.bots,
        tasksOpenable(workspace.list),
        workspace.list.tasksArchived,
        groupId,
        workspace.address.conversationId,
    );
    return {
        archivedSessions: workspace.list.archivedSessions,
        groupResume: workspace.groupResume,
        sessionCreateAvailable:
            online &&
            !workspace.conversationDelegated &&
            openGroup?.singleConversationId === undefined &&
            openGroup?.create !== undefined &&
            workspace.groupAccess.conversationRefusal === undefined &&
            workspaceLifecyclePhase(openGroup.lifecycle) !== "creating",
        tabs: paletteTabs(workspace, openGroup),
        taskDirectory: workspace.list.taskDirectory,
        visits: workspace.recentTabs,
        // The pane the workspace's own toggle shows, on the same condition:
        // a checkout still being prepared has nothing to put in it.
        ...(openGroup !== undefined && workspaceLifecyclePhase(openGroup.lifecycle) !== "creating"
            ? { panel: { open: panel.open } }
            : {}),
    };
}

/**
 * The palette over an open workspace. It exists to hold that one subscription:
 * the workspace repaints as fast as a transcript does, and reading it here
 * keeps those frames inside the palette instead of re-rendering the window
 * around it. Frame-coalesced for the same reason the window's dialogs are.
 */
function HappyAgentCommandPaletteSurface(
    props: HappyAgentPaletteSubject &
        HappyAgentPaletteActions & { workspace: HappyAgentWorkspaceStore },
) {
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const panel = useSyncExternalStore(
        props.workspace.panel.subscribe,
        props.workspace.panel.get,
        props.workspace.panel.get,
    );
    return (
        <HappyAgentCommandPalette
            {...props}
            facts={paletteFacts(workspace, panel, props.groupId, props.online)}
        />
    );
}

/** Everything the results are computed from, assembled once for either surface. */
function paletteContext(
    subject: HappyAgentPaletteSubject,
    facts: HappyAgentPaletteFacts,
): CommandPaletteContext {
    return {
        archivedSessions: facts.archivedSessions,
        bots: subject.bots,
        tasks: subject.tasks,
        chatId: subject.chatId,
        groupId: subject.groupId,
        happyAgentId: subject.happyAgentId,
        happyCloud: subject.happyCloud,
        projects: subject.projects,
        sessionCreateAvailable: facts.sessionCreateAvailable,
        tabs: facts.tabs,
        updateReady: subject.updateReady,
        workspaceCreateAvailable:
            subject.online &&
            subject.workspace !== undefined &&
            subject.workspaceCreateProjectId !== undefined,
        taskCreateAvailable: subject.taskCreateAvailable,
        ...(subject.sidebar ? { sidebar: subject.sidebar } : {}),
        ...(facts.panel ? { panel: facts.panel } : {}),
        ...(facts.taskDirectory ? { taskDirectory: facts.taskDirectory } : {}),
        sidebarListing: subject.sidebarListing,
        visits: facts.visits,
    };
}

/**
 * The window's command palette: one query over everything this machine holds,
 * and the settings it can change without going anywhere.
 *
 * The card owns its own focus, its Escape, and its ⌘K; the list owns nothing
 * but drawing. What is left here is the middle: which rows are offered, which
 * one Enter would run, and what running it does. The highlight is an index in
 * the state store rather than local state, and the rows are recomputed from
 * live snapshots on every render, so a session that finishes or a setting
 * changed from its own row moves under the reader without being asked to.
 */
/** A window with no machine has no clock, and its rows say no time. */
const PALETTE_CLOCK_NONE: Pick<HappyAgentClockStore, "get" | "subscribe"> = {
    get: () => 0,
    subscribe: () => () => {},
};

/** How many of the visited artifacts the palette reads titles for: as many as its Recent shows. */
const PALETTE_RECENT_ARTIFACTS_READ = 50;

/** How long a chat stays highlighted in the palette before it is loaded ahead of Enter. */
const PALETTE_INTENT_DWELL_MS = 60;

function HappyAgentCommandPalette(
    props: HappyAgentPaletteSubject & HappyAgentPaletteActions & { facts: HappyAgentPaletteFacts },
) {
    const palette = useSyncExternalStore(props.store.subscribe, props.store.get, props.store.get);
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    const titleShimmer = useSyncExternalStore(
        props.titleShimmer.subscribe,
        props.titleShimmer.get,
        props.titleShimmer.get,
    );
    const settings = useSyncExternalStore(
        props.settings.subscribe,
        props.settings.get,
        props.settings.get,
    );
    const surfaceCatalogStore = props.surfaceCatalog ?? happyAgentSurfaceCatalogStoreNoop;
    const surfaceCatalog = useSyncExternalStore(
        surfaceCatalogStore.subscribe,
        surfaceCatalogStore.get,
        surfaceCatalogStore.get,
    );
    // Subscribing is what starts the reading, so the palette's artifacts are
    // read while it is open and released the moment it closes.
    const artifactStore = props.artifacts ?? happyAgentArtifactCatalogStoreNoop;
    const artifactCatalog = useSyncExternalStore(
        artifactStore.subscribe,
        artifactStore.get,
        artifactStore.get,
    );
    // Subscribing is all it costs; the palette closing cancels a search still running.
    const searchStore = props.search ?? happyAgentSearchStoreNone;
    const search = useSyncExternalStore(searchStore.subscribe, searchStore.get, searchStore.get);
    // The artifacts among the visits are named by their live titles, asked for
    // while the palette is open; asking only records what is wanted.
    const titlesStore = props.artifactTitles ?? artifactTitlesStoreNoop;
    const artifactTitles = useSyncExternalStore(
        titlesStore.subscribe,
        titlesStore.get,
        titlesStore.get,
    );
    // No more than the list can show, so a long trail is not read all at once.
    const unreadArtifacts = props.facts.visits
        .flatMap((visit) => (visit.type === "artifact" ? [visit.artifactId] : []))
        .slice(0, PALETTE_RECENT_ARTIFACTS_READ)
        .filter((artifactId) => !artifactTitles.has(artifactId));
    if (unreadArtifacts.length > 0) titlesStore.request(unreadArtifacts);
    // The clock ticks every second while subscribed, but the times it feeds
    // read in minutes, so only the minute is taken: the palette repaints when
    // a label could change and not otherwise.
    const clock = props.clock ?? PALETTE_CLOCK_NONE;
    const now = useSyncExternalStore(
        clock.subscribe,
        () => Math.floor(clock.get() / 60_000) * 60_000,
        () => Math.floor(clock.get() / 60_000) * 60_000,
    );
    const results = commandPaletteResults({
        ...paletteContext(props, props.facts),
        artifactTitles,
        ...(props.messaging ? { messaging: props.messaging } : {}),
        // An answer to another query is no answer to this one.
        ...(search.status === "ready" && search.query === palette.query.trim()
            ? { remote: search.hits, remoteOpenable: search.openable }
            : {}),
        ...(props.messageReveal ? { messageReveal: true } : {}),
        ...(props.onBotOpen ? { botOpenable: true } : {}),
        ...(surfaceCatalog.availability === "available"
            ? {
                  surfaces: {
                      surfaces: surfaceCatalog.surfaces,
                      joined: new Set(surfaceCatalog.joined.map((surface) => surface.id)),
                  },
              }
            : {}),
        ...(artifactCatalog.availability === "available"
            ? { artifacts: artifactCatalog.artifacts }
            : {}),
        ...(props.automata
            ? {
                  automata: props.automata.map((automaton) => ({
                      id: automaton.id,
                      name: automaton.name,
                      archived: automaton.archivedAt !== null,
                      updatedAt: automaton.updatedAt,
                  })),
              }
            : {}),
        ...(props.spaces
            ? {
                  spaces: props.spaces.opened.map((entry) => ({
                      id: entry.spaceId,
                      title: props.spaces?.titles.get(entry.spaceId) || t().app.spaces.space,
                      preview: entry.preview,
                      imageUrl: props.spaces?.avatars.get(entry.spaceId),
                  })),
              }
            : {}),
        query: palette.query,
        scrollbarVisibility: appearance.scrollbarVisibility,
        themeMode: appearance.mode,
        themeModes: props.appearance.supportedModes,
        themes: appearance.themes,
        linkOpenPlacement: settings.linkOpenPlacement,
        titleShimmerEnabled: titleShimmer.titleShimmerEnabled,
    });
    const sections = results.sections.map(
        (section): CommandPaletteResultsSection => ({
            caption: section.label,
            id: section.id,
            rows: section.rows.map((row) => paletteResultsRow(row, props, now)),
        }),
    );
    // The list's own flat order, so the index the reader arrows through and the
    // order they are looking at cannot come apart.
    const length = commandPaletteResultsRows(sections).length;
    // A chat that stays highlighted for a moment is loaded ahead of Enter, as one whose sidebar
    // row the pointer rests on is, so committing it shows the conversation at once.
    const highlighted = useRef<CommandPaletteRow | undefined>(undefined);
    // eslint-disable-next-line react-hooks/refs -- the dwell timer reads the row highlighted when it fires: the latest render's, not the one that started it
    highlighted.current = commandPaletteRowAt(results, palette.activeIndex);
    const intentTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const highlightIntent = () => {
        clearTimeout(intentTimer.current);
        // The palette never lets focus leave its input, so the card holding focus is this one. A
        // palette closed, or closed and opened again, before the timer fires is a different card.
        const card = document.activeElement?.closest('[data-happy-desktop-ui="command-palette"]');
        intentTimer.current = setTimeout(() => {
            const row = highlighted.current;
            if (card?.isConnected !== true || row?.kind === "setting") return;
            const command = row?.command;
            if (command?.kind !== "chatOpen" && command?.kind !== "hiddenBotOpen") return;
            if (command.kind === "chatOpen" && command.archived) return;
            if (command.happyAgentId !== props.happyAgentId) return;
            props.workspace?.conversationPrefetch(command.chatId as HappyAgentSessionId);
        }, PALETTE_INTENT_DWELL_MS);
    };

    /** Runs one row. A settings row answers in place; anything else is a departure. */
    const rowCommit = (index: number) => {
        const row = commandPaletteRowAt(results, index);
        if (!row) return;
        if (row.kind === "setting") {
            paletteSettingCommit(row, props);
            return;
        }
        // The palette closes before the act rather than after it: navigation
        // moves the window under it, and a surface that goes away as a result
        // of what it did looks like it failed to.
        props.store.paletteClose();
        paletteCommandRun(row.command, props);
    };

    return (
        // A soft dim sets the card apart without hiding the window, and a
        // press anywhere outside it closes it. It hangs from the top, where a
        // type-ahead belongs, so the field stays put while the rows change.
        <ModalOverlay backdrop="soft" onDismiss={() => props.store.paletteClose()} placement="top">
            <CommandPalette
                onClose={() => props.store.paletteClose()}
                onQueryChange={(value) => {
                    props.store.queryUpdate(value);
                    searchStore.queryUpdate(value);
                    highlightIntent();
                }}
                onSelectionCommit={() => rowCommit(palette.activeIndex)}
                onNumberCommit={(number) => {
                    const index = results.numbered[number - 1];
                    if (index !== undefined) rowCommit(index);
                }}
                onSelectionMove={(direction) => {
                    const index = commandPaletteIndexMove(palette.activeIndex, direction, length);
                    props.store.activeIndexUpdate(index);
                    highlightIntent();
                }}
                placeholder={t().app.view.searchPlaceholder}
                query={palette.query}
            >
                <CommandPaletteResults
                    activeIndex={palette.activeIndex}
                    {...(palette.query.trim()
                        ? {
                              emptyDescription: t().app.view.tryDifferentSearch,
                              emptyLabel: t().app.view.noResults,
                          }
                        : { emptyLabel: t().app.view.nothingRecentYet })}
                    label={t().app.view.searchResults}
                    onActiveIndexChange={(index) => {
                        props.store.activeIndexUpdate(index);
                        highlightIntent();
                    }}
                    onSelect={(_id, index) => rowCommit(index)}
                    sections={sections}
                />
            </CommandPalette>
        </ModalOverlay>
    );
}

/** One computed row as the list draws it: a command, or a settings row itself. */
function paletteResultsRow(
    row: CommandPaletteRow,
    actions: HappyAgentPaletteActions,
    now: number,
): CommandPaletteResultsRow {
    if (row.kind === "setting")
        return {
            control: paletteSettingControl(row, actions),
            description: row.description,
            icon: row.icon,
            id: row.id,
            kind: "control",
            // The control is opaque to the list, so what it is called has to be
            // given: the same words the hosted FormRow shows.
            label: row.label,
        };
    return {
        id: row.id,
        kind: "command",
        title: row.title,
        ...(row.meta === undefined ? {} : { meta: row.meta }),
        ...(row.metaOverflow === undefined ? {} : { metaOverflow: row.metaOverflow }),
        // The lane the computed row already decided: a glyph, the thing's own
        // picture, or the product's mark for what kind of news this row is.
        ...(row.glyph.kind === "icon"
            ? { icon: row.glyph.name }
            : row.glyph.kind === "emphasis"
              ? { emphasis: row.glyph.emphasis }
              : {
                    // The rounded tile the sidebar gives the same row.
                    avatar: {
                        initials: row.glyph.initials,
                        type: "agent" as const,
                        ...(row.glyph.grayscale === undefined
                            ? {}
                            : { grayscale: row.glyph.grayscale }),
                        ...(row.glyph.imageUrl === undefined
                            ? {}
                            : { imageUrl: row.glyph.imageUrl }),
                        ...(row.glyph.icon === undefined ? {} : { icon: row.glyph.icon }),
                        ...(row.glyph.placeholderSeed === undefined
                            ? {}
                            : { placeholderSeed: row.glyph.placeholderSeed }),
                    },
                }),
        ...(row.visitedAt === undefined || now === 0
            ? {}
            : { time: localAgoTime(row.visitedAt, now) }),
        ...(row.shortcut ? { shortcut: row.shortcut } : {}),
    };
}

/**
 * A settings row, as the settings page itself renders it — the same `FormRow`,
 * the same control, the same words, wired to the same store action. The row in
 * the palette is that row, so changing it here is changing it there.
 */
function paletteSettingControl(
    row: CommandPaletteSettingRow,
    actions: HappyAgentPaletteActions,
): ReactNode {
    switch (row.setting) {
        case "themeMode":
            return (
                <FormRow
                    density="compact"
                    control={
                        <SegmentedControl
                            aria-label={row.label}
                            onChange={(value) =>
                                actions.appearance.appearanceSelect(value as ThemeMode)
                            }
                            segments={[...row.control.segments]}
                            size="small"
                            value={row.control.value}
                        />
                    }
                    description={row.description}
                    label={row.label}
                />
            );
        case "scrollbarVisibility":
            return (
                <FormRow
                    density="compact"
                    control={
                        <SegmentedControl
                            aria-label={row.label}
                            onChange={(value) =>
                                actions.appearance.scrollbarVisibilitySelect(
                                    value as ScrollbarVisibility,
                                )
                            }
                            segments={[...row.control.segments]}
                            size="small"
                            value={row.control.value}
                        />
                    }
                    description={row.description}
                    label={row.label}
                />
            );
        case "titleShimmer":
            return (
                <FormRow
                    density="compact"
                    control={
                        <Switch
                            aria-label={row.label}
                            checked={row.control.checked}
                            id={row.controlId}
                            onChange={(checked) => actions.titleShimmer.titleShimmerUpdate(checked)}
                            size="small"
                        />
                    }
                    description={row.description}
                    htmlFor={row.controlId}
                    label={row.label}
                />
            );
        case "linkOpenPlacement":
            return (
                <FormRow
                    density="compact"
                    control={
                        <SegmentedControl
                            aria-label={row.label}
                            onChange={(value) =>
                                actions.settings.linkOpenPlacementUpdate(
                                    value as HappyAgentLinkOpenPlacement,
                                )
                            }
                            segments={[...row.control.segments]}
                            size="small"
                            value={row.control.value}
                        />
                    }
                    description={row.description}
                    label={row.label}
                />
            );
    }
}

/**
 * Enter on a settings row. It moves the setting to the value the row already
 * carries and leaves the palette exactly where it was: the reader is looking at
 * the thing they changed, and taking the window away would be the one answer
 * they did not ask for.
 */
function paletteSettingCommit(row: CommandPaletteSettingRow, actions: HappyAgentPaletteActions) {
    switch (row.setting) {
        case "themeMode":
            actions.appearance.appearanceSelect(row.control.next);
            return;
        case "scrollbarVisibility":
            actions.appearance.scrollbarVisibilitySelect(row.control.next);
            return;
        case "titleShimmer":
            actions.titleShimmer.titleShimmerUpdate(row.control.next);
            return;
        case "linkOpenPlacement":
            actions.settings.linkOpenPlacementUpdate(row.control.next);
            return;
    }
}

/** What committing a row does, once the palette has stood down. */
function paletteCommandRun(
    command: CommandPaletteCommand,
    props: HappyAgentPaletteSubject & HappyAgentPaletteActions & { facts: HappyAgentPaletteFacts },
) {
    switch (command.kind) {
        case "chatOpen": {
            if (!command.archived) {
                // Opening a task the reader left puts it back at the top of
                // their Tasks, as the feed's and a profile's Open do. It opens
                // at once all the same: a task is open to them joined or not.
                const unjoined = props.facts.taskDirectory?.find(
                    (task) =>
                        task.workspaceId === command.groupId &&
                        task.membership === undefined &&
                        !props.tasks.some((joined) => joined.id === task.id),
                );
                if (unjoined && props.workspace && props.online)
                    void props.workspace.taskJoin(unjoined.id).catch(() => undefined);
                props.onChatSelect(command.happyAgentId, command.groupId, command.chatId);
                return;
            }
            // A closed session is asked of the host by id: it stopped listing
            // the agent when it was archived, so it is restored before it is
            // addressed — the same order the workspace's recents menu uses.
            const workspace = props.workspace;
            if (!workspace || !props.happyAgentOnline()) return;
            void workspace
                .conversationRestore(command.chatId as HappyAgentSessionId)
                .then(() =>
                    props.onChatSelect(command.happyAgentId, command.groupId, command.chatId),
                )
                .catch(() => undefined);
            return;
        }
        case "hiddenBotOpen":
            // Opening a bot the reader hid puts it back in the sidebar, as
            // the Bots heading's Show does.
            props.attention.botHiddenUpdate(command.happyAgentId, command.botId, false);
            props.onChatSelect(command.happyAgentId, command.groupId, command.chatId);
            return;
        case "workspaceOpen": {
            // A workspace opens where the reader left it, exactly as its
            // sidebar row does; one never visited falls back to its first chat.
            const resume =
                props.facts.groupResume?.get(command.groupId as HappyAgentGroupId) ??
                openGroupFind(props.projects, props.bots, props.tasks, [], command.groupId)
                    ?.conversations[0]?.id;
            props.onChatSelect(command.happyAgentId, command.groupId, resume);
            return;
        }
        case "fileOpen":
            props.onFileSelect(
                command.happyAgentId,
                command.groupId,
                props.chatId,
                command.path,
                command.fileKind,
            );
            return;
        case "sessionCreate": {
            const workspace = props.workspace;
            const group = openGroupFind(
                props.projects,
                props.bots,
                props.tasks,
                [],
                props.groupId,
                props.chatId,
            );
            if (
                !workspace ||
                !group?.create ||
                group.singleConversationId !== undefined ||
                !props.happyAgentOnline()
            )
                return;
            void workspace
                .conversationCreate(group.id, group.create, "command_palette")
                .catch(() => undefined);
            return;
        }
        case "workspaceCreate": {
            const workspace = props.workspace;
            const projectId = props.workspaceCreateProjectId;
            if (!workspace || projectId === undefined || !props.happyAgentOnline()) return;
            void workspace.worktreeCreate(projectId).catch(() => undefined);
            return;
        }
        case "taskCreate":
            if (props.taskCreateAvailable) props.onTaskCreateOpen?.(props.happyAgentId);
            return;
        case "settingsOpen":
            props.onSettingsOpen();
            return;
        case "settingsSectionOpen":
            if (props.onSettingsSectionOpen) props.onSettingsSectionOpen(command.section);
            else props.onSettingsOpen();
            return;
        case "updateApply":
            props.onUpdateApply?.();
            return;
        case "sidebarHiddenUpdate":
            props.sidebarVisibility.sidebarHiddenUpdate(command.hidden);
            return;
        case "messagingChannelOpen":
            props.onMessagingChannelOpen?.(command.channelId, command.messageId);
            return;
        case "surfaceOpen":
            props.onSurfaceOpen?.(command.happyAgentId, command.surfaceId);
            return;
        case "spaceOpen":
            props.onSpaceOpen?.(command.happyAgentId, command.spaceId, command.preview);
            return;
        case "artifactOpen":
            props.onArtifactOpen?.(command.happyAgentId, command.artifactId);
            return;
        case "vaultItemOpen":
            props.onVaultItemOpen?.(command.happyAgentId, command.surfaceId, command.itemId);
            return;
        case "userProfileOpen":
            props.onUserProfileOpen?.(command.happyAgentId, command.userId);
            return;
        case "happyLinkOpen":
            props.onHappyLinkOpen?.(command.url);
            return;
        case "automatonOpen":
            props.onAutomatonOpen?.(command.happyAgentId, command.automatonId);
            return;
        case "botOpen":
            props.onBotOpen?.(command.botId);
            return;
        case "panelToggle":
            props.workspace?.panel.panelToggle();
            return;
    }
}

/**
 * One Happy Agent's inbox inside the window's shell. It subscribes to nothing: the
 * window already reads this store for the sidebar count, so the queue and the
 * badge are one subscription and can never disagree about how many questions
 * are waiting.
 *
 * Naming an item's location and opening the session that asked are addressing
 * acts, which is why they live here rather than in the page: the page renders
 * questions, the window decides where they came from and where they lead.
 */
function HappyAgentInboxSurface(props: {
    onOpenSession(happyAgentId: string, groupId: string, chatId: string): void;
    projects: readonly HappyAgentProjectGroup[];
    happyAgentId: string;
    happyAgentOnline: () => boolean;
    snapshot: HappyAgentInboxSnapshot;
    store: HappyAgentInboxStore;
    unavailable?: string;
}) {
    const locate = (item: HappyAgentInboxItem) => {
        const scope = item.scope;
        if (!scope) return undefined;
        const project = props.projects.find((candidate) => candidate.id === scope.projectId);
        if (!project) return undefined;
        if (scope.kind === "project") return project.name;
        const worktree = project.worktrees.find((candidate) => candidate.id === scope.worktreeId);
        return worktree ? `${project.name} · ${worktree.name}` : project.name;
    };
    return (
        <HappyAgentInboxPage
            answered={props.snapshot.answered}
            {...(props.snapshot.error ? { error: props.snapshot.error } : {})}
            itemLocation={locate}
            itemTime={(item) =>
                inboxItemTime(item.status === "answered" ? item.resolvedAt : item.createdAt)
            }
            loading={props.snapshot.loading}
            messages={props.snapshot.messages}
            onAnswer={(itemId, answers) => {
                if (props.happyAgentOnline()) props.store.itemAnswer(itemId, answers);
            }}
            onMessageChange={(itemId, text) => props.store.itemMessageUpdate(itemId, text)}
            onMessageSubmit={(itemId) => {
                if (props.happyAgentOnline()) props.store.itemMessageSubmit(itemId);
            }}
            onSelectionChange={(itemId, answers) =>
                props.store.itemSelectionUpdate(itemId, answers)
            }
            selections={props.snapshot.selections}
            onOpenSession={(item) => {
                if (!item.scope) return;
                props.onOpenSession(
                    props.happyAgentId,
                    happyAgentSessionGroupIdOf(item.scope),
                    item.sessionId,
                );
            }}
            pending={props.snapshot.pending}
            submissions={props.snapshot.submissions}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}

/** When a question was asked or settled, as an absolute local time. */
function inboxItemTime(value: number | undefined): string | undefined {
    if (value === undefined) return undefined;
    return formatDate(value, { dateStyle: "medium", timeStyle: "short" });
}

/** When something happened to an artifact, as an absolute local time. */
function artifactTime(value: number): string {
    return formatDate(value, { dateStyle: "medium", timeStyle: "short" });
}

/**
 * How the artifact surfaces name places, people, and moments: the window's own
 * names for this Happy Agent's bots, tasks, projects, and conversations, and
 * the people the artifact stores have read.
 */
function artifactLabels(
    places: HappyAgentArtifactPlaces,
    people: ReadonlyMap<string, string>,
    peopleStore: HappyAgentArtifactPeopleStore,
): HappyAgentArtifactLabels {
    const names = happyAgentArtifactNames(places, people);
    return {
        author: (author) => happyAgentArtifactAuthorLabel(author, names),
        face: (author) => artifactFace(places, peopleStore, author),
        source: (source) => happyAgentArtifactSourceLabel(source, names),
        time: artifactTime,
    };
}

/**
 * An author's face, as the window draws them elsewhere: a person's photo or
 * their placeholder; an agent's bot, or its task's owner, or the placeholder
 * its conversation picks.
 */
function artifactFace(
    places: HappyAgentArtifactPlaces,
    peopleStore: HappyAgentArtifactPeopleStore,
    author: HappyAgentArtifactAuthor,
): HappyAgentArtifactFace {
    if (author.kind === "user") {
        if (author.userId === null) return { initials: "", type: "human" };
        const person = peopleStore.person(author.userId);
        return {
            initials: person ? ownerInitials(person.name) : "",
            placeholderSeed: author.userId,
            type: "human",
            ...(person?.imageUrl ? { imageUrl: person.imageUrl } : {}),
        };
    }
    if (author.kind === "agent") {
        const bot = places.bots.find(
            (entry) => entry.id === author.botId || entry.conversation.id === author.agentId,
        );
        if (bot) return { initials: ownerInitials(bot.name), type: "agent", ...botFace(bot) };
        const task = places.tasks.find((entry) => entry.conversation.id === author.agentId);
        if (task) return { ...taskFace(task), type: "agent" };
        return { initials: "", placeholderSeed: author.agentId, type: "agent" };
    }
    return { initials: "", type: "human" };
}

/**
 * Every place the catalog can be narrowed to: each kind of place, then each
 * bot, task, project, and workspace this window lists, by the name it lists
 * it under.
 */
function artifactSourceChoices(
    places: HappyAgentArtifactPlaces,
): readonly HappyAgentArtifactSourceChoice[] {
    return [
        { kind: "bot", label: t().app.view.anyBot },
        { kind: "task", label: t().app.view.anyTask },
        { kind: "project", label: t().app.view.anyProjectRoot },
        { kind: "workspace", label: t().app.view.anyWorkspace },
        { kind: "agent", label: t().app.view.anyOtherConversation },
        ...places.bots.map((bot) => ({ kind: "bot" as const, id: bot.id, label: bot.name })),
        ...places.tasks.map((task) => ({ kind: "task" as const, id: task.id, label: task.name })),
        ...places.projects.flatMap((project) => [
            { kind: "project" as const, id: project.id, label: project.name },
            ...project.worktrees.map((worktree) => ({
                kind: "workspace" as const,
                id: worktree.id,
                label: `${project.name} / ${worktree.name}`,
            })),
        ]),
    ];
}

/**
 * One Happy Agent's artifacts inside the window's shell: the catalog, or the
 * one artifact the address opens. The places come from the directory the
 * window already holds, so a bot or a project is called here what the sidebar
 * calls it.
 *
 * The catalog stays mounted out of sight while an artifact opened from it is
 * shown, so Back reveals the list where the reader left it — scrolled where it
 * was, with the pages it had read. A window that reaches an artifact some
 * other way has drawn no catalog, and draws none behind the viewer.
 */
function HappyAgentArtifactsSurface(props: {
    artifacts: HappyAgentArtifacts;
    artifactPage?: HtmlPreviewRenderer;
    /** Shows a live artifact's page, where the host has a browser for it. */
    artifactLive?: ArtifactLiveRenderer;
    /** Opens a live artifact's page as a browser tab beside the conversation the reader is in. */
    onLiveOpen?: ArtifactLiveTabOpen;
    artifactId?: HappyAgentArtifactId;
    /** The instance this machine's health named, which a link naming an instance must match. */
    instanceId?: string;
    /** A Happy Cloud server's web origin, whose web links name what is here. */
    webOrigin?: string;
    places: HappyAgentArtifactPlaces;
    onArtifactOpen(artifactId: string): void;
    onArtifactClose(): void;
}) {
    const peopleStore = props.artifacts.people();
    const people = useSyncExternalStore(peopleStore.subscribe, peopleStore.get, peopleStore.get);
    const labels = artifactLabels(props.places, people, peopleStore);
    // Only the view on screen is given content: the catalog out of sight keeps
    // what it last drew, or nothing when it was never on screen.
    const views =
        props.artifactId === undefined
            ? [
                  {
                      id: "catalog",
                      content: (
                          <HappyAgentArtifactCatalogSurface
                              artifacts={props.artifacts}
                              labels={labels}
                              onArtifactOpen={props.onArtifactOpen}
                              places={props.places}
                          />
                      ),
                  },
              ]
            : [
                  { id: "catalog" },
                  {
                      id: "viewer",
                      content: (
                          <HappyAgentArtifactViewerSurface
                              artifactId={props.artifactId}
                              {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                              {...(props.artifactLive ? { artifactLive: props.artifactLive } : {})}
                              {...(props.onLiveOpen ? { onLiveOpen: props.onLiveOpen } : {})}
                              artifacts={props.artifacts}
                              {...(props.instanceId === undefined
                                  ? {}
                                  : { instanceId: props.instanceId })}
                              {...(props.webOrigin === undefined
                                  ? {}
                                  : { webOrigin: props.webOrigin })}
                              labels={labels}
                              onArtifactOpen={props.onArtifactOpen}
                              onClose={props.onArtifactClose}
                          />
                      ),
                  },
              ];
    return (
        <RetainedViews
            activeId={props.artifactId === undefined ? "catalog" : "viewer"}
            views={views}
        />
    );
}

function HappyAgentArtifactCatalogSurface(props: {
    artifacts: HappyAgentArtifacts;
    labels: HappyAgentArtifactLabels;
    places: HappyAgentArtifactPlaces;
    onArtifactOpen(artifactId: string): void;
}) {
    const spaceUi = use(SpaceOpenContext);
    const store = props.artifacts.catalog();
    const catalog = useSyncExternalStore(store.subscribe, store.get, store.get);
    const creationStore = props.artifacts.creation();
    const creation = useSyncExternalStore(
        creationStore.subscribe,
        creationStore.get,
        creationStore.get,
    );
    if (catalog.availability === "unsupported")
        return (
            <EmptyState
                description={t().app.view.artifactsUnsupportedUpdate}
                icon="package"
                size="panel"
                title={t().app.view.noArtifactsHere}
            />
        );
    // A document refused in a conversation is said on the new tab it was asked from.
    const refused = creation.refused?.agentId === undefined ? creation.refused : null;
    return (
        <>
            <HappyAgentArtifactsPage
                onSpacesOpen={spaceUi?.surface.onCatalogOpen}
                catalog={catalog}
                create={{
                    types: HAPPY_AGENT_COLLABORATIVE_ARTIFACT_TYPES,
                    onCreate: creationStore.dialogOpen,
                    ...(refused === null
                        ? {}
                        : {
                              refused: {
                                  title: refused.title,
                                  message: refused.error.message,
                                  onDismiss: creationStore.refusedDismiss,
                              },
                          }),
                }}
                labels={props.labels}
                onArtifactOpen={props.onArtifactOpen}
                onDeletedShownChange={store.deletedShownUpdate}
                onLoadMore={store.pageNextLoad}
                onSourceChange={store.filterSourceUpdate}
                onTypeChange={store.filterTypeUpdate}
                sources={artifactSourceChoices(props.places)}
            />
            {creation.dialog.phase === "open" ? (
                <HappyAgentSurfaceCreateDialog
                    kind={creation.dialog.type}
                    onClose={creationStore.dialogClose}
                    onSubmit={(input) => {
                        // Opened once the Happy Agent has it, so the viewer
                        // never reads an artifact that is not there yet.
                        const made = creationStore.dialogSubmit(input.name, input.image);
                        made?.created.then(
                            () => props.onArtifactOpen(made.artifactId),
                            () => undefined,
                        );
                    }}
                />
            ) : null}
        </>
    );
}

/**
 * The `…` menu's icon items for the artifact a viewer shows, where the server
 * keeps entities' own icons and the artifact is still there to wear one.
 */
function artifactIconProps(
    artifacts: import("happy-desktop-state").HappyAgentArtifacts,
    viewer: import("happy-desktop-state").HappyAgentArtifactViewerSnapshot,
): {
    readonly icon?: { readonly set: boolean; onChange(): void; onRemove(): void };
} {
    const icons = artifacts.icons();
    if (!icons || viewer.artifact.type !== "ready") return {};
    const artifact = viewer.artifact.value;
    if (artifact.status !== "active") return {};
    const target = {
        kind: "artifact" as const,
        artifactId: artifact.id,
        name: artifact.title || t().content.untitled,
    };
    return {
        icon: {
            set: artifact.image !== null,
            onChange: () =>
                filePick(PICTURE_PICKER_ACCEPT, (file) => icons.avatarChoose(target, file)),
            onRemove: () => icons.avatarRemove(target),
        },
    };
}

function HappyAgentArtifactViewerSurface(props: {
    artifacts: HappyAgentArtifacts;
    /** Where a screenshot or recording of a page goes; absent, it is saved to disk. */
    capture?: BrowserPanelProps["capture"];
    artifactPage?: HtmlPreviewRenderer;
    artifactLive?: ArtifactLiveRenderer;
    onLiveOpen?: ArtifactLiveTabOpen;
    artifactId: HappyAgentArtifactId;
    labels: HappyAgentArtifactLabels;
    /** The instance this machine's health named, which a link naming an instance must match. */
    instanceId?: string;
    /** A Happy Cloud server's web origin, whose web links name what is here. */
    webOrigin?: string;
    /** Opens another artifact a Markdown version links to, as a step Back returns from. */
    onArtifactOpen(artifactId: string): void;
    onClose(): void;
}) {
    const genUiViewerHost = useGenUiViewerHost();
    const store = props.artifacts.viewer();
    const titlesStore = props.artifacts.titles();
    const titles = useSyncExternalStore(titlesStore.subscribe, titlesStore.get, titlesStore.get);
    // Only links to artifacts open from here; every other reference is named.
    const entities = messageReferencesCreate({
        onSpaceOpen: use(SpaceOpenContext)?.openInChat,
        instanceId: props.instanceId,
        webOrigin: props.webOrigin,
        titles,
        titlesStore,
        people: props.artifacts.people(),
        entities: messageReferenceEntities(undefined),
        onArtifactOpen: props.onArtifactOpen,
    });
    // The address decides which artifact the viewer holds, for exactly as long
    // as this surface shows it; leaving lets the viewer drop it and everything
    // read for it.
    useDisposableLease(props.artifactId, () => {
        store.artifactOpen(props.artifactId);
        return { [Symbol.dispose]: () => store.artifactOpen(undefined) };
    });
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    const shown = viewer.artifactId === props.artifactId ? viewer : VIEWER_OPENING;
    const editing = artifactEditorOf(use(ArtifactEditorContext), props.artifacts, shown, true);
    return (
        <HappyAgentArtifactViewer
            capture={props.capture ?? PAGE_CAPTURE_SAVE}
            genUi={genUiViewerHost}
            {...editing}
            entities={entities}
            labels={props.labels}
            onBack={props.onClose}
            onDeletionCancel={store.deletionCancel}
            onDeletionConfirm={store.deletionConfirm}
            onDeletionRequest={store.deletionRequest}
            {...artifactIconProps(props.artifacts, shown)}
            onFileDownload={(link) => {
                void fileDownload(link.file.path, { type: "url", url: link.url }).catch(
                    () => undefined,
                );
            }}
            onFileImageCopy={(link) => imageCopy(link.url)}
            memoryAccess={{
                onAllow: store.memoryAccessAllow,
                onDecline: store.memoryAccessDecline,
                onRevoke: store.memoryAccessRevoke,
                onErrorDismiss: store.memoryAccessErrorDismiss,
            }}
            rename={{
                onOpen: store.renameOpen,
                onCancel: store.renameCancel,
                onSubmit: store.renameSubmit,
            }}
            onVersionSelect={store.versionSelect}
            onMarkdownViewSelect={store.markdownViewSelect}
            onVersionsLoadMore={store.versionsNextLoad}
            {...(props.artifactPage ? { renderPage: props.artifactPage } : {})}
            {...(props.artifactLive ? { renderLive: props.artifactLive } : {})}
            {...(props.onLiveOpen && viewer.artifact.type === "ready"
                ? {
                      onLiveOpen: (live: HappyAgentArtifactLive) => {
                          const artifact = viewer.artifact;
                          if (artifact.type === "ready")
                              props.onLiveOpen!(artifact.value.id, live, artifact.value.title);
                      },
                  }
                : {})}
            viewer={shown}
        />
    );
}

/** How wide a Surface's shared chat opens: a conversation needs more than a file tree does. */
const SURFACE_CHAT_PANEL_WIDTH = 420;

/**
 * One Surface in the content area. Everything but its content is the same for
 * every type — its header names it and shows who is in it — and the content
 * is chosen by the type: a chat is shown, and a type this build has no view
 * for says so rather than guessing at one.
 */
function HappyAgentSurfaceContent(props: {
    surfaces: HappyAgentSurfaces;
    /** Who else is looking at the Surface, for its header. */
    viewers?: HappyAgentViewers;
    surfaceId: HappyAgentSurfaceId;
    /** The connection's clock, which a calendar's line across today follows. */
    clock: HappyAgentClockStore;
    places: SurfacePlaces;
    /** Why this Happy Agent cannot currently accept network actions. */
    unavailable?: string;
    /** Opens what an artifact, bot, or task Surface points at, joining a task first. */
    onTargetOpen: (surface: HappyAgentSurface) => void;
    /** The shared chat the address opens beside the Surface, when it does. */
    chat?: { readonly groupId: string; readonly chatId: string };
    /** Shows the shared chat, at the conversation it is, or hides it. */
    onChatShow: (location: HappyAgentSessionLocation | undefined) => void;
    /** The conversation that is the open chat, as the window composes it. */
    chatConversation: (
        chat: { readonly groupId: string; readonly chatId: string },
        surfaceName: string,
    ) => ReactNode;
    /** Shows a vault's HTML artifact entry served as a live site, where the host can. */
    artifactPage?: HtmlPreviewRenderer;
}) {
    const catalogStore = props.surfaces.catalog();
    const catalog = useSyncExternalStore(
        catalogStore.subscribe,
        catalogStore.get,
        catalogStore.get,
    );
    const surface = catalog.surfaces.find((entry) => entry.id === props.surfaceId);
    // Until the catalog names it the page is simply empty: a list made here is
    // in the catalog the moment it is asked for, and one opened on launch
    // appears as the catalog arrives, so there is no loader or error to show.
    // One the reader made here and the Happy Agent turned down says why
    // instead.
    if (surface === undefined) {
        const refusal = catalog.createsRefused.get(props.surfaceId);
        return refusal === undefined ? (
            <WindowDragRegion />
        ) : (
            <HappyAgentSurfaceNotMadePage
                name={refusal.name}
                reason={refusal.error.message}
                type={refusal.type}
            />
        );
    }
    // Chat Surfaces are retired for Happy Messaging, and the machine's monitor is
    // in Settings: a link to one says only that it is not available.
    if (!happyAgentSurfaceShown(surface.type))
        return (
            <>
                <WindowDragRegion />
                <EmptyState
                    description={t().app.view.notAvailableDescription}
                    icon="lock"
                    size="panel"
                    title={t().app.view.notAvailable}
                />
            </>
        );
    const view = surfaceViewOf(catalog, surface);
    const opening = catalog.chatsOpening.get(surface.id);
    // Shown from the moment it is asked for, so the reader sees it being made.
    const chatShown = props.chat !== undefined || opening !== undefined;
    const chatClose = () => {
        catalogStore.chatOpenCancel(surface.id);
        if (props.chat !== undefined) props.onChatShow(undefined);
    };
    // A reference whose target the reader cannot see has no chat they may
    // read either: the daemon guards it by the target's own access.
    const chat: HappyAgentSurfaceChatToggle | undefined =
        happyAgentSurfaceChatSupported(view.type) && surface.target?.state !== "unavailable"
            ? {
                  open: chatShown,
                  working: catalog.chatActivity.get(surface.id) === "running",
                  onToggle: () => {
                      if (chatShown) {
                          chatClose();
                          return;
                      }
                      catalogStore.chatOpen(surface.id).then(props.onChatShow, () => undefined);
                  },
              }
            : undefined;
    // A chat reads on its centred column until the reader widens it, and
    // stays as they left it.
    const expanded = catalog.expanded.has(surface.id);
    const width: HappyAgentSurfaceWidthToggle = {
        expanded,
        onToggle: () =>
            catalogStore.surfaceWidthUpdate(surface.id, expanded ? "centered" : "expanded"),
    };
    // The address only asks for the chat; where it is held is the Surface's
    // to say. An address naming any other conversation shows none, and the
    // window replaces it with the Surface's own.
    const found = catalog.chats.get(surface.id);
    const chatFound =
        props.chat !== undefined &&
        found !== undefined &&
        found.sessionId === surface.chatAgentId &&
        found.sessionId === props.chat.chatId &&
        found.groupId === props.chat.groupId
            ? found
            : undefined;
    // Once the chat's composer is there, stray typing lands in it; the
    // Surface's own field gives it up, and keeps it while the chat is still
    // being opened or could not be, and takes it back when the chat closes.
    const conversationShown = chatFound !== undefined && opening?.phase !== "failed";
    const viewers = (
        <HappyAgentViewersSlot
            target={{ type: "surface", id: surface.id }}
            viewers={props.viewers}
        />
    );
    const page = () => {
        if (surface.type.kind === "vault")
            return (
                <HappyAgentVaultSurface
                    {...(chat ? { chat } : {})}
                    viewers={viewers}
                    clock={props.clock}
                    {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                    store={props.surfaces.vault(surface.id)}
                    surface={view}
                    {...(catalog.viewer ? { viewer: catalog.viewer } : {})}
                />
            );
        if (
            surface.type.kind === "artifact" ||
            surface.type.kind === "bot" ||
            surface.type.kind === "task"
        )
            return (
                <HappyAgentSurfaceReferencePage
                    {...(chat ? { chat } : {})}
                    viewers={viewers}
                    onOpen={() => props.onTargetOpen(surface)}
                    reference={surfaceReferenceView(surface, props.places)}
                    surface={view}
                />
            );
        return <HappyAgentSurfaceUnsupportedPage surface={view} viewers={viewers} />;
    };
    // The layout is there whether or not the chat is, so opening it does not
    // remount the Surface's page and lose its scroll, caret, or edit.
    return (
        <TaskLayout
            defaultSize={{ kind: "fixed", side: SURFACE_CHAT_PANEL_WIDTH }}
            main={page()}
            side={
                chatShown && chat ? (
                    <HappyAgentSurfaceChatPanel
                        onClose={chatClose}
                        state={
                            opening?.phase === "failed"
                                ? { phase: "failed", message: opening.error.message }
                                : conversationShown
                                  ? { phase: "open" }
                                  : { phase: "opening" }
                        }
                        surfaceName={view.name}
                    >
                        {conversationShown && chatFound !== undefined
                            ? props.chatConversation(
                                  { groupId: chatFound.groupId, chatId: chatFound.sessionId },
                                  view.name,
                              )
                            : null}
                    </HappyAgentSurfaceChatPanel>
                ) : undefined
            }
        />
    );
}

/**
 * A Surface's shared chat, in the panel beside it. It is the ordinary
 * conversation the address opened — transcript, composer, model and access
 * controls — not a second chat of its own. Its composer claims stray typing:
 * opening the chat is the reader saying that is where they are writing now.
 *
 * Its folder has no file panel here, so a file the transcript names is not
 * opened from it, and a web link opens in the machine's browser.
 */
function HappyAgentSurfaceChat(props: {
    /**
     * The instance this machine's health named, which a link naming an
     * instance must match to resolve here; absent while it has not said.
     */
    instanceId: string | undefined;
    /** A Happy Cloud server's web origin: its links leave the app as links into it. */
    webOrigin: string | undefined;
    workspace: HappyAgentWorkspaceStore;
    groupId: string;
    chatId: string;
    surfaceName: string;
    /**
     * In an automaton's chat, since when a person's message waits for its
     * reply: the one thing its working line shows, since its agent never stops.
     */
    automatonReplyPending?: { readonly since: number } | null;
    /** Told when the reader sends in an automaton's chat, so the wait shows at once. */
    onAutomatonSend?: () => void;
    /** What the chat says while it has no messages, in place of the Surface's own words. */
    emptyContent?: ReactNode;
    artifacts?: HappyAgentArtifacts;
    /** Opens an artifact the transcript names; absent, it opens in the workspace's panel. */
    onArtifactBeside?: (artifactId: HappyAgentArtifactId, version?: number) => void;
    /** Opens a file of the chat's own folder the transcript names; absent, it opens nothing. */
    onFileOpen?: FileOpenHandler;
    /** Opens a file link the transcript names; absent, it opens nothing. */
    onFileLinkOpen?: FileLinkOpenHandler;
    /** Opens a person's profile, from their name, face, or a mention of them. */
    onPersonOpen?: (userId: string) => void;
    clock: HappyAgentClockStore;
    providerUsage?: HappyAgentProviderUsageStore;
    /** Which model configurations this client sends with, for the model picker's quick picks. */
    modelUses?: HappyAgentModelUsesStore;
    /** Each Happy Cloud provider's pool and accounts, for the model picker. */
    cloudUsage?: HappyAgentCloudUsageStore | undefined;
    /** Happy Cloud's providers, whose credentials name the picker's pool accounts. */
    cloudProviders?: HappyAgentCloudProvidersStore | undefined;
    /** The Happy Cloud account a chat runs on, which its model picker shows and moves. */
    cloudChatAccountOf?:
        | ((agentId: string) => HappyAgentCloudChatAccountStore | undefined)
        | undefined;
    viewerId: string;
    happyAgentOnline: () => boolean;
    /** Why this Happy Agent cannot currently accept network actions. */
    unavailable?: string;
    onChatSelect: (groupId: string | undefined, chatId?: string) => void;
    onExternalLinkOpen: (url: string) => void;
    platform?: "desktop" | "web";
    /** The Surfaces the chat's references can name, and where one opens. */
    referenceSurfaces?: MessageReferenceSurfaces;
    /** The handbook pages links in the transcript can name, and where one opens. */
    referenceHandbook?: MessageHandbookPages;
    /** Opens a bug report about a message that failed to display, prefilled with what names it. */
    onInvalidMessageReport?: (
        sessionId: string,
        messageId: string,
        errors: readonly string[],
    ) => void;
}) {
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const modelUsageWatch = useComposerModelUsageWatch(
        props.providerUsage,
        props.cloudUsage,
        props.cloudProviders,
    );
    // The address applies the conversation before this renders; one still
    // naming another is the moment between, and reads as still loading.
    const conversation =
        workspace.conversation.type === "ready" &&
        workspace.conversation.value.conversationId !== props.chatId
            ? SURFACE_CHAT_LOADING
            : workspace.conversation;
    const writeRefusal = props.unavailable ?? workspace.groupAccess.conversationRefusal;
    return (
        <HappyAgentConversationBody
            activitySelected={false}
            {...(props.automatonReplyPending === undefined
                ? {}
                : { automatonReplyPending: props.automatonReplyPending })}
            {...(props.onAutomatonSend ? { onAutomatonSend: props.onAutomatonSend } : {})}
            instanceId={props.instanceId}
            webOrigin={props.webOrigin}
            {...(props.artifacts ? { artifacts: props.artifacts } : {})}
            {...(props.onArtifactBeside ? { onArtifactBeside: props.onArtifactBeside } : {})}
            {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
            referenceEntities={messageReferenceEntities(workspace.list)}
            {...chiefOfStaffNameProps(workspace.list.chiefOfStaff)}
            onReferenceGroupOpen={(groupId, agentId) => props.onChatSelect(groupId, agentId)}
            {...(props.referenceSurfaces ? { referenceSurfaces: props.referenceSurfaces } : {})}
            {...(props.referenceHandbook ? { referenceHandbook: props.referenceHandbook } : {})}
            modelUsageWatch={modelUsageWatch}
            modelUses={props.modelUses}
            cloudChatAccountOf={props.cloudChatAccountOf}
            cloudProviders={props.cloudProviders}
            conversation={conversation}
            emptyContent={
                props.emptyContent ?? (
                    <EmptyState
                        description={t().app.view.sharedChatDescription({
                            name: props.surfaceName,
                        })}
                        icon="chat"
                        size="panel"
                        title={t().app.view.oneChatForEveryoneHere}
                    />
                )
            }
            focusOnType
            groupId={props.groupId}
            groupName={props.surfaceName}
            now={now}
            onChatSelect={(groupId, chatId) => props.onChatSelect(groupId, chatId)}
            onFileOpen={props.onFileOpen ?? (() => undefined)}
            onFileLinkOpen={props.onFileLinkOpen ?? (() => undefined)}
            onLinkOpen={(url) => props.onExternalLinkOpen(url)}
            linkOpenDefault="browser"
            canAbort
            readOnly={false}
            happyAgentOnline={props.happyAgentOnline}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
            {...(writeRefusal === undefined ? {} : { writeRefusal })}
            {...(props.onInvalidMessageReport === undefined
                ? {}
                : { onInvalidMessageReport: props.onInvalidMessageReport })}
            viewerId={props.viewerId}
            workspace={props.workspace}
        />
    );
}

const SURFACE_CHAT_LOADING = { type: "loading" } as const;

/** What a reference Surface's page says about what it points at. */
function surfaceReferenceView(
    surface: HappyAgentSurface,
    places: SurfacePlaces,
): HappyAgentSurfaceReferenceView {
    const target = surface.target;
    if (target === undefined) return { phase: "resolving" };
    if (target.state === "unavailable") return { phase: "unavailable", kind: target.kind };
    const joined = target.kind !== "task" || places.tasks.some((task) => task.id === target.id);
    return {
        phase: "available",
        kind: target.kind,
        name: target.name,
        action: joined ? "open" : "join",
    };
}

/** A document artifact's editor, read from its own store for as long as it is on screen. */
function HappyAgentDocumentSurface(props: {
    store: HappyAgentSurfaceDocumentStore;
    user: DocumentEditorUser;
    focusOnType: boolean;
    onLinkOpen: (url: string) => void;
}) {
    const store = props.store;
    const document = useSyncExternalStore(store.subscribe, store.get, store.get);
    const content = ((): HappyAgentDocumentSurfaceContent => {
        switch (document.status) {
            case "loading":
            case "missing":
                return { kind: document.status };
            case "readOnly":
                return { kind: "readOnly", text: document.text };
            case "live":
                return {
                    kind: "live",
                    ydoc: document.ydoc,
                    user: props.user,
                    presence: document.presence,
                    onPresence: store.presenceUpdate,
                    onPointerPress: store.pointerPressUpdate,
                    sync: document.sync,
                    ...(document.failure === undefined
                        ? {}
                        : { failure: document.failure.message }),
                };
        }
    })();
    return (
        <HappyAgentDocumentSurfacePage
            content={content}
            // A document made here opens with the caret in its empty first line.
            {...(document.status === "live" && document.madeHere
                ? { focusKey: document.surfaceId }
                : {})}
            focusOnType={props.focusOnType}
            onLinkOpen={props.onLinkOpen}
        />
    );
}

/** The minute a clock is in, so a calendar redraws once a minute rather than every tick. */
function clockMinuteOf(clock: HappyAgentClockStore): number {
    return Math.floor(clock.get() / 60_000) * 60_000;
}

/** A calendar artifact's editor, read from its own store for as long as it is on screen. */
function HappyAgentCalendarSurface(props: {
    store: HappyAgentCalendarStore;
    clock: HappyAgentClockStore;
}) {
    const store = props.store;
    const calendar = useSyncExternalStore(store.subscribe, store.get, store.get);
    const now = useSyncExternalStore(
        props.clock.subscribe,
        () => clockMinuteOf(props.clock),
        () => clockMinuteOf(props.clock),
    );
    return (
        <HappyAgentCalendarSurfacePage
            calendar={calendar}
            now={now}
            onAllDayChange={store.editorAllDayUpdate}
            onClose={store.editorClose}
            onDelete={store.editorDelete}
            onDraftMove={store.editorTimingUpdate}
            onDraftOpen={store.draftOpen}
            onEndDateChange={store.editorEndDateUpdate}
            onEndMinutesChange={store.editorEndMinutesUpdate}
            onFailureDismiss={store.failureDismiss}
            onLocationChange={store.editorLocationUpdate}
            onNotesChange={store.editorNotesUpdate}
            onOccurrenceMove={store.occurrenceTimingUpdate}
            onOccurrenceOpen={store.occurrenceEditOpen}
            onPeriodStep={store.periodStep}
            onRecurrenceChange={store.editorRecurrenceUpdate}
            onSave={store.editorSave}
            onStartDateChange={store.editorStartDateUpdate}
            onStartMinutesChange={store.editorStartMinutesUpdate}
            onTimeZoneChange={store.editorTimeZoneUpdate}
            onTitleChange={store.editorTitleUpdate}
            onTodayShow={store.todayShow}
            onViewChange={store.viewUpdate}
            onWeekShow={store.weekShow}
            timeZones={calendarTimeZones()}
        />
    );
}

/**
 * Every vault the reader can see, beside the chosen one's own page. Which
 * vault, and the folder or file open in it, is the address: picking a vault,
 * going into a folder, opening a file and closing it each navigate, so the
 * window's Back and Forward walk them. The route's loader shows the address
 * in the vault's store; the Trash, a version, and the history panel stay the
 * store's own.
 */
function HappyAgentFilesSurface(props: {
    surfaces: HappyAgentSurfaces;
    /** The vault the address names, if it names one. */
    vaultId?: string;
    clock: HappyAgentClockStore;
    artifactPage?: HtmlPreviewRenderer;
    /** Shows a vault, and a folder or file in it, by navigating. */
    onPlaceOpen: (surfaceId: string, itemId?: string) => void;
}) {
    const filesStore: HappyAgentFilesStore = props.surfaces.files();
    const files = useSyncExternalStore(filesStore.subscribe, filesStore.get, filesStore.get);
    const catalogStore = props.surfaces.catalog();
    const catalog = useSyncExternalStore(
        catalogStore.subscribe,
        catalogStore.get,
        catalogStore.get,
    );
    // With no vault in the address the first one listed is shown, until the
    // reader picks one.
    const shownId = props.vaultId ?? files.vaults[0]?.surface.id;
    const shown = files.vaults.find((entry) => entry.surface.id === shownId);
    const main: HappyAgentFilesPageMain =
        files.availability === "unsupported"
            ? { kind: "unsupported" }
            : shown !== undefined
              ? {
                    kind: "vault",
                    page: (
                        <HappyAgentVaultSurface
                            key={shown.surface.id}
                            clock={props.clock}
                            {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                            place={(itemId) => props.onPlaceOpen(shown.surface.id, itemId)}
                            store={props.surfaces.vault(shown.surface.id)}
                            surface={surfaceViewOf(catalog, shown.surface)}
                            {...(catalog.viewer ? { viewer: catalog.viewer } : {})}
                        />
                    ),
                }
              : files.availability === "checking"
                ? { kind: "loading" }
                : props.vaultId !== undefined
                  ? { kind: "missing" }
                  : { kind: "none" };
    return (
        <HappyAgentFilesPage
            main={main}
            onVaultSelect={(surfaceId) => {
                if (surfaceId !== shownId) props.onPlaceOpen(surfaceId);
            }}
            {...(shownId === undefined ? {} : { selectedId: shownId })}
            stale={files.error !== undefined}
            vaults={files.vaults.map((entry) => ({
                id: entry.surface.id,
                name: surfaceLabel(entry.surface),
                ...(entry.surface.image ? { image: entry.surface.image } : {}),
                contents: entry.contents,
                defaultVault: entry.defaultVault,
            }))}
        />
    );
}

/** A vault Surface, read from its own store for as long as it is on screen. */
function HappyAgentVaultSurface(props: {
    /** Who else is looking at it, for its header. */
    viewers?: ReactNode;
    store: HappyAgentVaultStore;
    surface: HappyAgentSurfaceView;
    viewer?: { readonly userId: string | null };
    artifactPage?: HtmlPreviewRenderer;
    chat?: HappyAgentSurfaceChatToggle;
    clock: HappyAgentClockStore;
    /**
     * Where folders and files open when the address says where the vault is:
     * the folder or file, or the root when absent. Without it the vault
     * moves about in its store alone.
     */
    place?: (itemId?: string) => void;
}) {
    const genUiViewerHost = useGenUiViewerHost();
    const store = props.store;
    const vault = useSyncExternalStore(store.subscribe, store.get, store.get);
    const place = props.place;
    // The Trash is not in the address: what is in it is opened in the store.
    const inTrash = vault.location.kind === "trash";
    const now = useSyncExternalStore(
        props.clock.subscribe,
        () => clockMinuteOf(props.clock),
        () => clockMinuteOf(props.clock),
    );
    return (
        <HappyAgentVaultSurfacePage
            viewers={props.viewers}
            {...(props.chat ? { chat: props.chat } : {})}
            genUi={genUiViewerHost}
            {...(props.artifactPage ? { renderPage: props.artifactPage } : {})}
            {...(props.viewer ? { viewer: props.viewer } : {})}
            onDialogClose={store.dialogClose}
            onDialogOpen={store.dialogOpen}
            onItemDelete={store.itemDelete}
            onItemDownload={async (itemId, version) => {
                const download = store.downloadOf(itemId, version);
                if (download === undefined) throw new Error("This can no longer be saved.");
                await fileDownload(download.fileName, { type: "url", url: download.url });
            }}
            onImageCopy={imageCopy}
            onItemImageCopy={(itemId) => {
                const download = store.downloadOf(itemId);
                if (download === undefined)
                    return Promise.reject(new Error("This can no longer be copied."));
                return imageCopy(download.url);
            }}
            onItemTextCopy={(itemId) => {
                const download = store.downloadOf(itemId);
                if (download === undefined)
                    return Promise.reject(new Error("This can no longer be copied."));
                return textCopy(download.url);
            }}
            onItemMove={store.itemMove}
            onItemOpen={
                place && !inTrash
                    ? (itemId) => {
                          // Shown at once; the address then makes it a step Back walks.
                          store.itemOpen(itemId);
                          place(itemId);
                      }
                    : store.itemOpen
            }
            onItemRename={store.itemRename}
            onItemSelect={store.itemSelect}
            onFailureDismiss={store.failureDismiss}
            onFilesUpload={store.filesUpload}
            onFolderCreate={store.folderCreate}
            onFolderOpen={
                place
                    ? (folderId) => {
                          store.folderOpen(folderId);
                          place(folderId ?? undefined);
                      }
                    : store.folderOpen
            }
            onFolderRoleChange={store.folderRoleUpdate}
            onHistoryMoreLoad={store.historyMoreLoad}
            onPreviewClose={
                place && vault.preview !== undefined && !vault.preview.inTrash
                    ? () => {
                          const parentId = vault.preview?.file?.parentId ?? undefined;
                          store.previewClose();
                          place(parentId);
                      }
                    : store.previewClose
            }
            onPreviewPanelChange={store.previewPanelUpdate}
            onPreviewVersionSelect={store.previewVersionSelect}
            onRetentionChange={store.retentionUpdate}
            onTrashRestore={store.trashRestore}
            onTrashShow={store.trashShow}
            onUploadDismiss={store.uploadDismiss}
            onUploadRetry={store.uploadRetry}
            onVersionPinnedChange={store.versionPinnedUpdate}
            onVersionRestore={store.versionRestore}
            now={now}
            surface={props.surface}
            thumbnailOf={store.thumbnailOf}
            vault={vault}
        />
    );
}

/** A todo list artifact's editor, read from its own store for as long as it is on screen. */
function HappyAgentTodoSurface(props: { store: HappyAgentTodoListStore; focusOnType: boolean }) {
    const store = props.store;
    const list = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentTodoSurfacePage
            focusOnType={props.focusOnType}
            list={list}
            onCompletedShownChange={store.completedShownUpdate}
            onDraftChange={store.draftUpdate}
            onDraftSubmit={store.draftSubmit}
            onTodoCompletedChange={(todoId, completed) =>
                store.todoStatusUpdate(todoId, completed ? "completed" : "active")
            }
            onTodoDelete={store.todoDelete}
            onTodoEditCancel={store.todoEditCancel}
            onTodoEditCommit={store.todoEditCommit}
            onTodoEditStart={store.todoEditStart}
            onTodoEditTextChange={store.todoEditTextUpdate}
            onTodoMove={store.todoMove}
        />
    );
}

/**
 * The artifact a reference in the conversation opened, beside it in the side
 * panel. It is the same viewer the Artifacts page shows, held in a store of
 * its own, opened on the version the reference named when it named one.
 */
/**
 * A Gen UI version open in a viewer is not in a conversation, so its controls
 * can open links and copy, but have no chat to send a message to.
 */
/**
 * What a Gen UI document may reach on the addressed machine wherever it is
 * shown: one plugin's page, for a `plugin` action, and its secret forms, a
 * Happy Agent's or a cluster's. Each is absent where the machine offers none,
 * which leaves those buttons disabled.
 */
interface GenUiMachineHost {
    readonly pluginOpen?: (pluginId: string) => void;
    readonly settingsLinks?: MessageSettingsLinks;
    /** Opens a Happy link a card's `open` or link names, as the same link in a message does. */
    readonly happyLinkOpen?: (url: string) => void;
    /** Whether the server saves the secret forms of inline cards it recorded with their calls. */
    readonly inlineCards?: boolean;
    /** Whether the server takes a computer owner's answer on a pending `join_computer` card. */
    readonly computeApprovalCards?: boolean;
    /** Explains computers and asks this person's Chief of Staff for a team one. */
    readonly teamComputers?: GenUiTeamComputersHost;
    /** Submits plugin taps and secret saves; absent, a tap only opens the page. */
    readonly results?: HappyAgentGenUiActionResultsStore;
    /** Gen UI forms' local answers and their submission; absent where the server takes no forms. */
    readonly forms?: import("happy-desktop-state").HappyAgentGenUiFormsStore;
    /** The same store for automata's chats, which have forms whatever the server's `forms` says. */
    readonly automatonForms?: import("happy-desktop-state").HappyAgentGenUiFormsStore;
    readonly secrets?: GenUiSecretHost;
    readonly clusterSecrets?: GenUiClusterSecretHost;
    readonly handbook?: GenUiHandbookHost;
    /** Every chat's GenUI Forms, drawn in the tray above each composer and in the chat list. */
    readonly formRequests?: import("happy-desktop-state").HappyAgentFormRequestsStore;
}
const GenUiMachineContext = createContext<GenUiMachineHost>({});

/** A surface's forms, read from its one subscription; `writable` is each conversation's own. */
type GenUiMachineForms = Omit<GenUiMessageForms, "writable">;

const EMPTY_SPACE_NAVIGATION: import("happy-desktop-state").SpaceNavigation = {
    opened: [],
    titles: new Map(),
    avatars: new Map(),
    shareable: new Set(),
};
const spaceNavigationNone = () => EMPTY_SPACE_NAVIGATION;
const spaceSubscribeNone = () => () => undefined;
const SpaceOpenContext = createContext<
    | {
          readonly surface: SpacesProps;
          readonly openInChat: (spaceId: string, preview: boolean) => void;
      }
    | undefined
>(undefined);

/** Searches the window's work for words typed into a new tab, as ⌘K does. */
const WindowSearchContext = createContext<((query: string) => void) | undefined>(undefined);

/**
 * What the live editor of a document, todo list, or calendar artifact needs
 * from the addressed machine, wherever a viewer shows one: the clock a
 * calendar reads, who is writing in a document, and who else is looking.
 * Absent with no machine addressed, and the viewer says it opens in its editor.
 */
interface ArtifactEditorHost {
    readonly clock: HappyAgentClockStore;
    readonly user: DocumentEditorUser;
    readonly viewers?: HappyAgentViewers;
    /** Follows a link the reader opens in a document: a Happy link here, a web address outside. */
    readonly linkOpen: (url: string) => void;
}
const ArtifactEditorContext = createContext<ArtifactEditorHost | undefined>(undefined);
/**
 * Opens the Inference settings from a model picker's Manage accounts, on a
 * Happy Cloud server. A local machine's picker asks its Chief of Staff instead.
 */
const AccountsManageContext = createContext<(() => void) | undefined>(undefined);
/**
 * This desktop as one of the reader's computers on the addressed Happy Cloud
 * server, which a conversation's composer reads to say that its agent works
 * here. Absent anywhere else, such as on the web or a local Happy Agent.
 */
const ThisComputerContext = createContext<HappyAgentThisComputerStore | undefined>(undefined);

/**
 * The live editor a viewer shows as a collaborative artifact's content, and
 * who else is looking at it, once the artifact is read. Each list, document,
 * and calendar keeps its store in the connection's artifacts.
 */
function artifactEditorOf(
    host: ArtifactEditorHost | undefined,
    artifacts: HappyAgentArtifacts,
    viewer: HappyAgentArtifactViewerSnapshot,
    focusOnType: boolean,
): { readonly editor?: ReactNode; readonly viewers?: ReactNode } {
    const state = viewer.artifact;
    if (host === undefined || state.type !== "ready") return {};
    const artifact = state.value;
    if (artifact.status !== "active" || !happyAgentArtifactCollaborative(artifact.type)) return {};
    const viewers = (
        <HappyAgentViewersSlot
            target={{ type: "artifact", id: artifact.id }}
            viewers={host.viewers}
        />
    );
    switch (artifact.type) {
        case "todo":
            return {
                viewers,
                editor: (
                    <HappyAgentTodoSurface
                        focusOnType={focusOnType}
                        key={artifact.id}
                        store={artifacts.todoList(artifact.id)}
                    />
                ),
            };
        case "rich_document":
            return {
                viewers,
                editor: (
                    <HappyAgentDocumentSurface
                        focusOnType={focusOnType}
                        key={artifact.id}
                        onLinkOpen={host.linkOpen}
                        store={artifacts.document(artifact.id)}
                        user={host.user}
                    />
                ),
            };
        case "calendar":
            return {
                viewers,
                editor: (
                    <HappyAgentCalendarSurface
                        clock={host.clock}
                        key={artifact.id}
                        store={artifacts.calendar(artifact.id)}
                    />
                ),
            };
    }
}

const GEN_UI_NONE_MAP = new Map<string, never>();
const GEN_UI_NONE = { get: () => GEN_UI_NONE_MAP, subscribe: () => () => undefined };

/**
 * The machine's Gen UI reach for one surface. A `plugin` tap opens its page and
 * starts watching for its setup; an element's state is joined from the loaded
 * messages of its version's origin conversation and this window's submissions.
 */
function useGenUiMachine() {
    const {
        results: resultsStore,
        forms: formsStore,
        automatonForms: automatonFormsStore,
        ...given
    } = use(GenUiMachineContext);
    const store = resultsStore ?? GEN_UI_NONE;
    const toldStore = resultsStore?.conversations ?? GEN_UI_NONE;
    // Both are the connection's one forms store, served to automata whatever the server says.
    const formsSource = formsStore ?? automatonFormsStore ?? GEN_UI_NONE;
    const local = useSyncExternalStore(store.subscribe, store.get, store.get);
    const told = useSyncExternalStore(toldStore.subscribe, toldStore.get, toldStore.get);
    // One subscription for every form on the surface; each card looks its own up.
    const formsLocal = useSyncExternalStore(
        formsSource.subscribe,
        formsSource.get,
        formsSource.get,
    );
    const formsOf = (
        source: import("happy-desktop-state").HappyAgentGenUiFormsStore,
    ): GenUiMachineForms => ({
        local: (call) =>
            formsLocal.get(happyAgentGenUiFormKey(call)) ?? HAPPY_AGENT_GEN_UI_FORM_EMPTY,
        draftUpdate: source.formDraftUpdate,
        errorsUpdate: source.formErrorsUpdate,
        submit: source.formSubmit,
    });
    const forms = formsStore && formsOf(formsStore);
    const automatonForms = automatonFormsStore && formsOf(automatonFormsStore);
    const machine = {
        ...given,
        ...(forms ? { forms } : {}),
        ...(automatonForms ? { automatonForms } : {}),
    };
    if (!resultsStore) return machine;
    const results = (source: HappyAgentGenUiSource) =>
        happyAgentGenUiElementStates(source, told, local);
    const pluginOpen = machine.pluginOpen;
    const plugins: GenUiPluginHost | undefined = pluginOpen
        ? {
              open: (pluginId, tap) => {
                  // A plugin already set up here only opens its page.
                  if (tap && results(tap.source).get(tap.element)?.outcome.type !== "success")
                      resultsStore.pluginSetupWatch(tap.source, tap.element, pluginId);
                  pluginOpen(pluginId);
              },
          }
        : undefined;
    const handbook: GenUiHandbookHost = {
        preview: (page) =>
            resultsStore.handbookPreview(
                page.itemId as import("happy-desktop-state").HappyAgentHandbookItemId,
                page.seq,
                page.baseRevision,
            ),
        apply: resultsStore.handbookApply,
        rights: resultsStore.handbookRights,
    };
    const computeApprovals: GenUiComputeApprovalHost | undefined = machine.computeApprovalCards
        ? { decide: resultsStore.computeApprovalDecide }
        : undefined;
    return {
        ...machine,
        results,
        handbook,
        ...(plugins ? { plugins } : {}),
        ...(computeApprovals ? { computeApprovals } : {}),
    };
}

/** The Gen UI host of an artifact viewer, which has no conversation to send to. */
function useGenUiViewerHost() {
    return genUiInlineHostCreate({ ...useGenUiMachine(), linkOpen: openExternalLink });
}

function HappyAgentArtifactPanelViewerSurface(props: {
    artifacts: HappyAgentArtifacts;
    /** Where a screenshot or recording of a page goes; absent, it is saved to disk. */
    capture?: BrowserPanelProps["capture"];
    entities?: MessageReferences;
    /** Follows a file link a Markdown version carries; absent, each reads as its label. */
    onFileLinkOpen?: FileLinkOpenHandler;
    artifactPage?: HtmlPreviewRenderer;
    artifactLive?: ArtifactLiveRenderer;
    onLiveOpen?: ArtifactLiveTabOpen;
    places: HappyAgentArtifactPlaces;
    view: HappyAgentPanelArtifactView;
    /** Records the version the reader picked, absent for the latest. */
    onVersionChange?: (version: number | undefined) => void;
    /**
     * The group's own viewer, which `HappyAgentPanelToolViews` opens on the
     * tab's artifact, so a group's artifact tab shown again finds what it read.
     */
    viewerId: string;
}) {
    const genUiViewerHost = useGenUiViewerHost();
    const store = props.artifacts.tabViewer(props.viewerId);
    const peopleStore = props.artifacts.people();
    const people = useSyncExternalStore(peopleStore.subscribe, peopleStore.get, peopleStore.get);
    const { artifactId } = props.view;
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    const shown = viewer.artifactId === artifactId ? viewer : VIEWER_OPENING;
    // Beside a chat, typing stays the chat's.
    const editing = artifactEditorOf(use(ArtifactEditorContext), props.artifacts, shown, false);
    return (
        <HappyAgentArtifactViewer
            capture={props.capture ?? PAGE_CAPTURE_SAVE}
            genUi={genUiViewerHost}
            {...editing}
            {...(props.entities ? { entities: props.entities } : {})}
            {...(props.onFileLinkOpen ? { onFileLinkOpen: props.onFileLinkOpen } : {})}
            labels={artifactLabels(props.places, people, peopleStore)}
            onDeletionCancel={store.deletionCancel}
            onDeletionConfirm={store.deletionConfirm}
            onDeletionRequest={store.deletionRequest}
            {...artifactIconProps(props.artifacts, shown)}
            onFileDownload={(link) => {
                void fileDownload(link.file.path, { type: "url", url: link.url }).catch(
                    () => undefined,
                );
            }}
            onFileImageCopy={(link) => imageCopy(link.url)}
            memoryAccess={{
                onAllow: store.memoryAccessAllow,
                onDecline: store.memoryAccessDecline,
                onRevoke: store.memoryAccessRevoke,
                onErrorDismiss: store.memoryAccessErrorDismiss,
            }}
            rename={{
                onOpen: store.renameOpen,
                onCancel: store.renameCancel,
                onSubmit: store.renameSubmit,
            }}
            onVersionSelect={(number) => {
                store.versionSelect(number);
                // The view opens on the version picked here again, after a restart too.
                props.onVersionChange?.(store.get().versionSelected);
            }}
            onMarkdownViewSelect={store.markdownViewSelect}
            onVersionsLoadMore={store.versionsNextLoad}
            {...(props.artifactPage ? { renderPage: props.artifactPage } : {})}
            {...(props.artifactLive ? { renderLive: props.artifactLive } : {})}
            {...(props.onLiveOpen && viewer.artifact.type === "ready"
                ? {
                      onLiveOpen: (live: HappyAgentArtifactLive) => {
                          const artifact = viewer.artifact;
                          if (artifact.type === "ready")
                              props.onLiveOpen!(artifact.value.id, live, artifact.value.title);
                      },
                  }
                : {})}
            tab
            viewer={shown}
        />
    );
}

/**
 * A channel's side pane among people: Activity, pinned first, listing what the
 * channel sent, then whatever the reader opened from the channel beside it — a
 * web page in their own profile, an artifact, a picture or a recording. Every
 * page stays mounted while its tab does, so going back to one finds it where
 * it was.
 */
function HappyMessagingSidePane(props: {
    store: HappyMessagingSideStore;
    /** Everything the channel sent, newest first. */
    items: readonly HappyMessagingChannelItem[];
    /** Names its tab viewers apart from every other channel's. */
    channelId: HappyMessagingChannelId;
    artifacts?: HappyAgentArtifacts;
    artifactPage?: HtmlPreviewRenderer;
    places: HappyAgentArtifactPlaces;
    browserContent?: BrowserContentRenderer;
    browserConnectionId: string | null;
    /** Opens a page in the reader's own browser, from a page's bar. */
    onExternalOpen: (url: string) => void;
    /** Opens Settings › Browser, from the gear on a page's bar. */
    onBrowserSettingsOpen?: () => void;
    mediaSource?: (
        digest: HappyMessagingFileDigest,
        variant?: "preview" | "poster",
    ) => string | undefined;
    /** Saves a document someone sent, as clicking it in the channel does. */
    onFileDownload: (file: HappyMessagingFile) => void;
    /** What every row's time is told against. */
    clock: HappyAgentClockStore;
    /** Everyone on the server, by user ID, for a profile tab's name. */
    people: ReadonlyMap<string, HappyMessagingPerson>;
    viewerId?: string;
    /** One person's profile, read live while its tab is in front; absent off Happy Cloud. */
    userProfile?: (userId: string) => HappyAgentUserProfileStore | undefined;
    /** Opens one of the tasks a profile lists. */
    onProfileTaskOpen: (task: HappyAgentUserProfileTask) => void;
    /** Opens or starts the reader's direct message with someone. */
    onMessage: (userId: string) => void;
}) {
    const { store } = props;
    const side = useSyncExternalStore(store.subscribe, store.get, store.get);
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const titlesStore = props.artifacts?.titles() ?? artifactTitlesStoreNoop;
    const titles = useSyncExternalStore(titlesStore.subscribe, titlesStore.get, titlesStore.get);
    const activityShown = side.open && side.activeId === "activity";
    const unread = props.items.flatMap((item) =>
        item.kind === "artifact" && !titles.has(item.artifactId) ? [item.artifactId] : [],
    );
    if (activityShown && unread.length > 0) titlesStore.request(unread);
    const active = side.tabs.find((tab) => tab.id === side.activeId);
    const artifactTab = active?.kind === "artifact" ? active : undefined;
    const viewerId = (tabId: string) => `messaging:${props.channelId}:${tabId}`;
    const artifactReady = useArtifactViewerReady(
        artifactTab && props.artifacts
            ? props.artifacts.tabViewer(viewerId(artifactTab.id))
            : undefined,
        artifactTab?.artifactId,
        undefined,
    );
    const itemOpen = (id: string) => {
        const item = props.items.find((candidate) => candidate.id === id);
        if (item === undefined) return;
        store.itemSelect(id);
        if (item.kind === "artifact") store.artifactOpen(item.artifactId);
        else if (item.file.kind === "photo" || item.file.kind === "video") store.mediaOpen(item);
        else props.onFileDownload(item.file);
    };
    const strip: TabItem[] = [
        {
            closable: false,
            pinned: true,
            icon: "feed",
            id: "activity",
            label: t().app.rows.activity,
        },
        ...side.tabs.map(
            (tab): TabItem =>
                tab.kind === "page"
                    ? { closable: true, icon: "globe", id: tab.id, label: tab.label }
                    : tab.kind === "artifact"
                      ? {
                            closable: true,
                            icon: "package",
                            id: tab.id,
                            label: artifactTabLabelOf(titles, titlesStore, tab.artifactId),
                        }
                      : tab.kind === "person"
                        ? {
                              closable: true,
                              icon: "users",
                              id: tab.id,
                              label: props.people.get(tab.userId)?.name ?? t().app.view.profile,
                          }
                        : {
                              closable: true,
                              icon: tab.file.kind === "photo" ? "image" : "play",
                              id: tab.id,
                              label: tab.file.name,
                          },
        ),
    ];
    const personTab = active?.kind === "person" ? active : undefined;
    const profileStore = personTab ? props.userProfile?.(personTab.userId) : undefined;
    const mediaUrl = (digest: HappyMessagingFileDigest) => props.mediaSource?.(digest);
    return (
        <TabbedPane
            activeId={side.activeId}
            closeLabel={t().app.tabs.close}
            closePresentation="overlay"
            data-testid="happy-messaging-side"
            onClose={(tabId) => store.tabClose(tabId as HappyMessagingSideTabId)}
            onSelect={(tabId) => {
                if (tabId === "activity") store.activitySelect();
                else store.tabSelect(tabId as HappyMessagingSideTabId);
            }}
            overflowFade
            size="medium"
            tabSizing="content"
            tabs={strip}
        >
            {side.tabs.map((tab) =>
                tab.kind === "page" ? (
                    <BrowserPanel
                        active={tab.id === side.activeId}
                        capture={PAGE_CAPTURE_SAVE}
                        context={browserLocalContext()}
                        initialUrl={tab.url}
                        key={tab.id}
                        onExternalOpen={props.onExternalOpen}
                        onLocationChange={(url) => store.pageUpdate(tab.id, { url })}
                        {...(props.onBrowserSettingsOpen
                            ? { onSettingsOpen: props.onBrowserSettingsOpen }
                            : {})}
                        onTitleChange={(title) => store.pageUpdate(tab.id, { title })}
                        {...(props.browserContent
                            ? {
                                  renderContent: (browserProps: BrowserContentProps) =>
                                      // The person's own profile, on no agent's
                                      // network. A page it opens stays in it,
                                      // beside it.
                                      props.browserContent!({
                                          ...browserProps,
                                          retention: { id: tab.id, owner: store },
                                          target: { local: true },
                                          browserPopupRequested: (url) => store.pageOpen(url),
                                      }),
                              }
                            : {})}
                    />
                ) : null,
            )}
            {side.activeId === "activity" ? (
                <HappyAgentActivityPanel
                    backgroundProcesses={[]}
                    {...(props.items.length > 0
                        ? {
                              leading: (
                                  <ChatAttachmentsList
                                      now={now}
                                      onRowOpen={itemOpen}
                                      rows={messagingItemRows({
                                          items: props.items,
                                          titles,
                                          ...(props.mediaSource
                                              ? { mediaSource: props.mediaSource }
                                              : {}),
                                      })}
                                      {...(side.itemSelectedId === undefined
                                          ? {}
                                          : { selectedId: side.itemSelectedId })}
                                  />
                              ),
                          }
                        : {})}
                    now={now}
                    placement="panel"
                    subagents={[]}
                    tasks={[]}
                />
            ) : artifactTab && props.artifacts ? (
                artifactReady ? (
                    <HappyAgentArtifactPanelViewerSurface
                        artifacts={props.artifacts}
                        {...(props.browserContent
                            ? {
                                  artifactLive: artifactLiveRendererCreate(
                                      props.browserContent,
                                      props.browserConnectionId,
                                  ),
                              }
                            : {})}
                        {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                        places={props.places}
                        view={{ artifactId: artifactTab.artifactId }}
                        viewerId={viewerId(artifactTab.id)}
                    />
                ) : null
            ) : active?.kind === "media" ? (
                ((url) =>
                    active.file.kind === "photo" ? (
                        <ImageViewer
                            content={
                                url === undefined ? { type: "unavailable" } : { type: "url", url }
                            }
                            key={active.id}
                            name={active.file.name}
                            tone="panel"
                        />
                    ) : (
                        <VideoViewer
                            content={
                                url === undefined ? { type: "unavailable" } : { type: "url", url }
                            }
                            key={active.id}
                            name={active.file.name}
                            tone="panel"
                        />
                    ))(mediaUrl(active.file.digest))
            ) : personTab ? (
                profileStore ? (
                    <HappyAgentUserProfileSurface
                        {...userProfileIdentityOf(
                            personTab.userId,
                            props.people.get(personTab.userId),
                        )}
                        clock={props.clock}
                        key={personTab.id}
                        onTaskOpen={props.onProfileTaskOpen}
                        {...(personTab.userId === props.viewerId
                            ? {}
                            : { onMessage: () => props.onMessage(personTab.userId) })}
                        placement="panel"
                        store={profileStore}
                    />
                ) : (
                    <EmptyState
                        description={t().app.view.profilesUnsupported}
                        icon="users"
                        size="panel"
                        title={props.people.get(personTab.userId)?.name ?? t().app.view.profile}
                    />
                )
            ) : null}
        </TabbedPane>
    );
}

/**
 * An artifact the reader moved out of the side panel, as a tab of the main
 * content: the same viewer again, on the version it was on when it moved. A
 * tab is ended by its own close button and has no page behind it to go back
 * to, so the viewer offers no way back.
 *
 * The tab reads its own viewer, which `HappyAgentMainViews` opens on the
 * tab's artifact before this is ever shown, so a tab kept out of sight and
 * shown again finds what it read still there.
 */
function HappyAgentArtifactTabSurface(props: {
    artifacts: HappyAgentArtifacts;
    /** Where a screenshot or recording of a page goes; absent, it is saved to disk. */
    capture?: BrowserPanelProps["capture"];
    entities?: MessageReferences;
    /** Follows a file link a Markdown version carries; absent, each reads as its label. */
    onFileLinkOpen?: FileLinkOpenHandler;
    artifactPage?: HtmlPreviewRenderer;
    artifactLive?: ArtifactLiveRenderer;
    onLiveOpen?: ArtifactLiveTabOpen;
    places: HappyAgentArtifactPlaces;
    tab: Extract<HappyAgentPanelTabSnapshot, { kind: "artifact" }>;
    /** Records the version the reader picked, absent for the latest. */
    onVersionChange?: (version: number | undefined) => void;
    /** The header a task's pane gives the tab; absent, the viewer draws its own. */
    pane?: PaneHeaderChrome;
}) {
    const genUiViewerHost = useGenUiViewerHost();
    const store = props.artifacts.tabViewer(props.tab.id);
    const peopleStore = props.artifacts.people();
    const people = useSyncExternalStore(peopleStore.subscribe, peopleStore.get, peopleStore.get);
    const { artifactId } = props.tab;
    const viewer = useSyncExternalStore(store.subscribe, store.get, store.get);
    const shown = viewer.artifactId === artifactId ? viewer : VIEWER_OPENING;
    // Beside a chat, typing stays the chat's.
    const editing = artifactEditorOf(use(ArtifactEditorContext), props.artifacts, shown, false);
    return (
        <HappyAgentArtifactViewer
            capture={props.capture ?? PAGE_CAPTURE_SAVE}
            genUi={genUiViewerHost}
            {...editing}
            {...(props.entities ? { entities: props.entities } : {})}
            {...(props.onFileLinkOpen ? { onFileLinkOpen: props.onFileLinkOpen } : {})}
            labels={artifactLabels(props.places, people, peopleStore)}
            onDeletionCancel={store.deletionCancel}
            onDeletionConfirm={store.deletionConfirm}
            onDeletionRequest={store.deletionRequest}
            {...artifactIconProps(props.artifacts, shown)}
            onFileDownload={(link) => {
                void fileDownload(link.file.path, { type: "url", url: link.url }).catch(
                    () => undefined,
                );
            }}
            onFileImageCopy={(link) => imageCopy(link.url)}
            memoryAccess={{
                onAllow: store.memoryAccessAllow,
                onDecline: store.memoryAccessDecline,
                onRevoke: store.memoryAccessRevoke,
                onErrorDismiss: store.memoryAccessErrorDismiss,
            }}
            rename={{
                onOpen: store.renameOpen,
                onCancel: store.renameCancel,
                onSubmit: store.renameSubmit,
            }}
            onVersionSelect={(number) => {
                store.versionSelect(number);
                // The view opens on the version picked here again, after a restart too.
                props.onVersionChange?.(store.get().versionSelected);
            }}
            onMarkdownViewSelect={store.markdownViewSelect}
            onVersionsLoadMore={store.versionsNextLoad}
            {...(props.artifactPage ? { renderPage: props.artifactPage } : {})}
            {...(props.artifactLive ? { renderLive: props.artifactLive } : {})}
            {...(props.onLiveOpen && viewer.artifact.type === "ready"
                ? {
                      onLiveOpen: (live: HappyAgentArtifactLive) => {
                          const artifact = viewer.artifact;
                          if (artifact.type === "ready")
                              props.onLiveOpen!(artifact.value.id, live, artifact.value.title);
                      },
                  }
                : {})}
            tab
            {...(props.pane ? { pane: props.pane } : {})}
            viewer={shown}
        />
    );
}

/** Opens a live artifact's page as a browser tab, bound to that artifact. */
type ArtifactLiveTabOpen = (
    artifactId: HappyAgentArtifactId,
    live: HappyAgentArtifactLive,
    title: string,
) => void;

/**
 * What the viewer shows in the one commit between an address naming an
 * artifact and the viewer being told to open it, so the previous artifact is
 * never drawn under the new address.
 */
const VIEWER_OPENING = {
    artifact: { type: "loading" },
    versions: [],
    versionsLoading: false,
    versionsHasMore: false,
    files: [],
    content: { type: "loading" },
    markdownView: "document",
    deletion: { phase: "idle" },
    rename: { phase: "closed" },
    memoryAccess: { phase: "none" },
} as const satisfies import("happy-desktop-state").HappyAgentArtifactViewerSnapshot;

/** The identity of a chat's narrowing, so the list is told only when it changes. */
function artifactChatContextKey(context: HappyAgentArtifactChatContext | undefined): string {
    if (context === undefined) return "none";
    const narrowing = (value: HappyAgentArtifactChatContext["chat"]): string =>
        value.by === "agent" ? `agent:${value.agentId}` : `${value.kind}:${value.id}`;
    return context.place
        ? `${narrowing(context.chat)}|${context.place.kind}:${narrowing(context.place.narrowing)}`
        : narrowing(context.chat);
}

/**
 * The side panel's list of what the open chat has published. The chat the
 * panel sits beside narrows it; the reader widens it to the chat's place or to
 * everything.
 */
function HappyAgentArtifactsPanelSurface(props: {
    artifacts: HappyAgentArtifacts;
    context?: HappyAgentArtifactChatContext;
    places: HappyAgentArtifactPlaces;
    onArtifactOpen(artifactId: string): void;
}) {
    const store = props.artifacts.panel();
    // Navigation decides which chat the list sits beside; the list is told
    // once per chat rather than on every render of the workspace around it.
    useDisposableLease(artifactChatContextKey(props.context), () => {
        store.contextApply(props.context);
        return { [Symbol.dispose]: () => undefined };
    });
    const catalog = useSyncExternalStore(store.subscribe, store.get, store.get);
    const peopleStore = props.artifacts.people();
    const people = useSyncExternalStore(peopleStore.subscribe, peopleStore.get, peopleStore.get);
    return (
        <HappyAgentArtifactsPanel
            catalog={catalog}
            labels={artifactLabels(props.places, people, peopleStore)}
            onArtifactOpen={props.onArtifactOpen}
            onLoadMore={store.pageNextLoad}
            onScopeChange={store.scopeUpdate}
        />
    );
}

interface HappyAgentWorkspaceSurfaceProps {
    /**
     * Makes a draft thread's page a New Tab: Thread, Channel or DM over the
     * places to go or a finder, with what sending and going need. Absent, the
     * draft keeps the plain new-thread page.
     */
    newTab?: NewTabHost;
    /** This Happy Agent runs no workspaces, so its empty pane offers no project. */
    workspacesUnavailable?: true;
    /** Who else is looking at the session on screen, for its tab strip. */
    viewers?: HappyAgentViewers;
    /**
     * The instance this machine's health named, which a link naming an
     * instance must match to resolve here; absent while it has not said.
     */
    instanceId: string | undefined;
    /** A Happy Cloud server's web origin: its links leave the app as links into it. */
    webOrigin: string | undefined;
    /** The Surfaces the transcript's references can name, and where one opens. */
    referenceSurfaces?: MessageReferenceSurfaces;
    /** The handbook pages links in the transcript can name, and where one opens. */
    referenceHandbook?: MessageHandbookPages;
    /** Opens a person's profile, from their name, face, or a mention of them. */
    onPersonOpen?: (userId: string) => void;
    /** The machine's artifacts, present only once it has said it keeps them. */
    artifacts?: HappyAgentArtifacts;
    /** The repositories a cloud agent checked out; absent anywhere but Happy Cloud. */
    checkoutsOf?: (agentId: string) => HappyAgentCheckoutsStore | undefined;
    /** What each joined task's checkouts changed, as the sidebar counts them. */
    taskRepositories?: TaskRepositories;
    /** Every checkout of a cloud task's agents; absent anywhere but Happy Cloud. */
    taskCheckoutsOf?: (agentIds: readonly string[]) => HappyAgentCheckoutsStore | undefined;
    /** Settings' own dialogs, which the Activity tab opens for its computer and repositories. */
    settingsDialogs?: ActivitySettingsDialogs;
    /**
     * Agents' live activities on a server that keeps them, which the Activity
     * tab lists for the open conversation's agent.
     */
    activities?: import("happy-desktop-state").HappyAgentActivities;
    /** What agents opened on their computers, which the Activity tab and the header offer. */
    previews?: import("happy-desktop-state").HappyAgentPreviews;
    /** Opens the conversation of the agent an activity belongs to. */
    onActivityAgentOpen?: (agentId: string) => void;
    /** Shows an HTML artifact opened beside the conversation as a site of its own. */
    artifactPage?: HtmlPreviewRenderer;
    /** Opens one artifact in the viewer. */
    onArtifactOpen?: (artifactId: string) => void;
    /** Account usage for the model picker's account submenu; read only while that submenu is open. */
    providerUsage?: HappyAgentProviderUsageStore;
    /** Which model configurations this client sends with, for the model picker's quick picks. */
    modelUses?: HappyAgentModelUsesStore;
    /** Each Happy Cloud provider's pool and accounts, for the model picker. */
    cloudUsage?: HappyAgentCloudUsageStore | undefined;
    /** Happy Cloud's providers, whose credentials name the picker's pool accounts. */
    /** The server's home cards, offered on a new thread's page. */
    homeCards?: import("happy-desktop-state").HappyAgentHomeCardsStore;
    cloudProviders?: HappyAgentCloudProvidersStore | undefined;
    /** The Happy Cloud account a chat runs on, which its model picker shows and moves. */
    cloudChatAccountOf?:
        | ((agentId: string) => HappyAgentCloudChatAccountStore | undefined)
        | undefined;
    /** The conversation a voice call points at in this Happy Agent, marked on its tab. */
    voiceFocusSessionId?: string;
    browserConnectionId: string | null;
    /** Unified outer route and daemon health for this already materialized Happy Agent. */
    availability: HappyAgentAvailabilitySnapshot;
    restarting?: boolean;
    /** Re-reads unified availability when a retained network handler fires. */
    happyAgentOnline: () => boolean;
    /** Joined conversation-list + active-conversation product store. */
    workspace: HappyAgentWorkspaceStore;
    /** Opens a bug report about a message that failed to display, prefilled with what names it. */
    onInvalidMessageReport?: (
        sessionId: string,
        messageId: string,
        errors: readonly string[],
    ) => void;
    /**
     * The tiers every Changes listing is split by. The host's, whichever
     * machine this workspace is on: tiers are one list for the whole window,
     * and Settings edits the host's.
     */
    changeTiers?: HappyAgentChangeTiersStore;
    /**
     * The Happy Agent's projects, for the surfaces that address a project the window is
     * not currently open on — the settings dialog reached from any row.
     */
    projects: readonly HappyAgentProjectGroup[];
    /** Ticking clock feeding relative timestamps in the conversation list. */
    clock: HappyAgentClockStore;
    appearance: AppearanceStore;
    platform?: "desktop" | "web";
    browserContent?: BrowserContentRenderer;
    htmlPreview?: HtmlPreviewRenderer;
    mediaWindow?: MediaWindowOpener;
    /** Whether active session titles shimmer in the tab strip. */
    titleShimmerEnabled: boolean;
    /** Identity of the human reading and writing this Happy Agent. */
    viewerId: string;
    groupId?: string;
    chatId?: string;
    onChatSelect(groupId: string | undefined, chatId?: string, replace?: boolean): void;
    onChatClose(groupId: string, chatId: string, fallbackChatId?: string): boolean;
    /** Selects a chat of this Happy Agent and brings its row into view in the sidebar. */
    /** Shows a chat's row in the sidebar; absent in a window without one. */
    onSidebarReveal?(groupId: string, chatId: string): void;
    /** See the window's own `chatWindow`. */
    chatWindow?: { close(): void };
    /** Opens a chat in a window of its own; absent where there are none. */
    onChatWindowOpen?(groupId: string, chatId: string): void;
    onFileClose(groupId: string, path: string): void;
    onFileSelect(
        groupId: string,
        chatId: string | undefined,
        path: string,
        kind: HappyAgentFileTabKind,
        replace?: boolean,
    ): void;
    /** Opens one web address in the machine's own browser rather than in an embedded tab. */
    onExternalLinkOpen(url: string): void;
    /** Opens Settings › Browser, from the gear on a browser tab. */
    onBrowserSettingsOpen?(): void;
    /** Which of the two places a plain click on a link goes, marked in its menu. */
    linkOpenDefault: LinkOpenPlacement;
    /** Which pane has focus, and the peek over main; see `AppHappyAgentViewProps.workspacePlace`. */
    place: HappyAgentWorkspacePlaceStore;
}

/**
 * One Happy Agent's workspace. It subscribes once each to that Happy Agent's connection,
 * workspace, panel, clock, and appearance stores (no local React state) and
 * composes the shared `happy-desktop-ui` components, including `ConversationView`
 * for the selected conversation and the desktop affordances (the model and
 * effort pickers beneath the composer, the settings
 * dialog holding the view toggles and access pickers, and the usage and activity
 * panels) passed into that surface.
 *
 * The right panel is the workspace's tool column: terminals now, other kinds of
 * tab later. It is a second subscription rather than part of the workspace
 * snapshot because a live terminal repaints far faster than the conversation does
 * and must not drag this whole surface through a render to do it.
 *
 * Until this Happy Agent's daemon connection is live it shows the connection status with
 * a retry. Which conversation is shown comes from the route through `chatId`, and
 * choosing another one is a navigation request; materialization and every draft
 * keystroke live in the workspace store outside React, so this component stays a
 * pure projection.
 */
/**
 * The model picker's account-usage feed for one session. The picker treats a
 * new watch as a new lease on the daemon's usage reads, so it keeps one identity
 * for as long as the store does.
 */
function useComposerModelUsageWatch(
    store: HappyAgentProviderUsageStore | undefined,
    cloudUsage: HappyAgentCloudUsageStore | undefined,
    cloudProviders: HappyAgentCloudProvidersStore | undefined,
): ComposerModelUsageWatch | undefined {
    return useMemo(
        () =>
            store
                ? happyAgentComposerModelUsageWatch(
                      store,
                      cloudUsage && cloudProviders
                          ? { usage: cloudUsage, providers: cloudProviders }
                          : undefined,
                  )
                : undefined,
        [store, cloudUsage, cloudProviders],
    );
}

const MODEL_USES_NONE = {
    get: (): HappyAgentModelUsesDocument | undefined => undefined,
    subscribe: () => () => undefined,
};

/** The model picker's quick-pick tally, held for as long as the picker's owner is mounted. */
function useModelUses(
    store: HappyAgentModelUsesStore | undefined,
): HappyAgentModelUsesDocument | undefined {
    const source = store ?? MODEL_USES_NONE;
    return useSyncExternalStore(source.subscribe, source.get, source.get);
}

/**
 * Counts one send with the configuration the composer is on, as the picker
 * shows it, when the draft has something to send.
 */
function modelUseRecord(
    store: HappyAgentModelUsesStore | undefined,
    menus: HappyAgentMenusSnapshot | undefined,
    composer: ComposerSource,
) {
    const draft = composer.get();
    if (!store || !menus || (draft.text.trim() === "" && draft.attachments.length === 0)) return;
    const effort = menus.currentEffort ?? menus.currentOption?.defaultEffort;
    const efforts = menus.currentOption?.efforts ?? [];
    store.modelUseRecord({
        providerId: menus.currentProviderId,
        modelId: menus.currentModelId,
        ...(effort !== undefined && efforts.some((option) => option.level === effort)
            ? { effort }
            : {}),
    });
}

function HappyAgentWorkspaceSurface(props: HappyAgentWorkspaceSurfaceProps) {
    const modelUsageWatch = useComposerModelUsageWatch(
        props.providerUsage,
        props.cloudUsage,
        props.cloudProviders,
    );
    const creationStore = props.artifacts?.creation();
    const creation = useSyncExternalStore(
        creationStore?.subscribe ?? checkoutsSubscribeNoop,
        creationStore?.get ?? creationNoop,
        creationStore?.get ?? creationNoop,
    );
    const checkoutsStore =
        props.chatId === undefined ? undefined : props.checkoutsOf?.(props.chatId);
    const checkouts = useSyncExternalStore(
        checkoutsStore?.subscribe ?? checkoutsSubscribeNoop,
        checkoutsStore?.get ?? checkoutsNoop,
        checkoutsStore?.get ?? checkoutsNoop,
    );
    // Which pane has focus and the peek over main: the window's, read by
    // Back, Escape and the keyboard's pane commands alike.
    const placeStore = props.place;
    const place = useSyncExternalStore(placeStore.subscribe, placeStore.get, placeStore.get);
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const panel = useSyncExternalStore(
        props.workspace.panel.subscribe,
        props.workspace.panel.get,
        props.workspace.panel.get,
    );
    const now = useSyncExternalStore(props.clock.subscribe, props.clock.get, props.clock.get);
    const appearance = useSyncExternalStore(
        props.appearance.subscribe,
        props.appearance.get,
        props.appearance.get,
    );
    // Read once the workspace is on screen, which is each start of the app and
    // each switch of server, and followed while it stays there.
    const homeCardsStore = props.homeCards ?? happyAgentHomeCardsStoreNone;
    const homeCards = useSyncExternalStore(
        homeCardsStore.subscribe,
        homeCardsStore.get,
        homeCardsStore.get,
    );
    const newTab = useSyncExternalStore(newTabStore.subscribe, newTabStore.get, newTabStore.get);
    const newTabMessagingStore = props.newTab?.messaging ?? happyMessagingStoreNoop;
    const newTabMessaging = useSyncExternalStore(
        newTabMessagingStore.subscribe,
        newTabMessagingStore.get,
        newTabMessagingStore.get,
    );
    // A materialized workspace is a Happy Agent lifetime, not a connection lifetime.
    // Health only changes what this mounted surface may do and what it says
    // about the state already on screen.
    const availability = props.availability;
    const connectionRefusal = availability.refusal;
    // A shutdown also closes admission, without claiming that it is a restart.
    const composerConnectionRefusal =
        connectionRefusal ??
        (availability.admitting === false ? t().app.view.notAcceptingMessages : undefined);
    const happyAgentOnline = props.happyAgentOnline;
    const terminalHappyAgentAvailability = availability.online
        ? undefined
        : availability.state === "reconnecting"
          ? ("reconnecting" as const)
          : ("unavailable" as const);

    // Inside an open project the directory is already decided, so every "new
    // session" affordance here starts one in it rather than asking again.
    const groupConversationCreate = (
        group: OpenGroup,
        source: HappyAgentConversationSource = "workspace",
    ) => {
        if (!happyAgentOnline() || !group.create) return;
        void props.workspace
            .conversationCreate(group.id, group.create, source)
            .catch(() => undefined);
    };

    const projects = workspace.list.projects;
    const rows = projects.type === "ready" ? projects.value : [];
    // What may be done in the addressed checkout, as the state decided it.
    // Connection health stays separate: each control combines the relevant
    // durable refusal with connection state at the boundary where it acts.
    const access = workspace.groupAccess;
    // Why a chat cannot be started here or sent to. A workspace whose checkout
    // Happy Agent is still preparing refuses the second and not the first, so the two
    // reasons are kept apart all the way down to the controls: a composer reads
    // this one, while file and terminal actions read the write refusal above it.
    const openGroupChatRefusal = access.conversationRefusal;
    // The agents the list does not hold that were read by id, such as an
    // archived subtask a message links to: a reference names one, and opening
    // it shows its conversation.
    const agentTitlesStore = props.workspace.agentTitles();
    const agentTitles = useSyncExternalStore(
        agentTitlesStore.subscribe,
        agentTitlesStore.get,
        agentTitlesStore.get,
    );
    const openGroup = openGroupFind(
        rows,
        workspace.list.bots,
        tasksOpenable(workspace.list),
        workspace.list.tasksArchived,
        props.groupId,
        props.chatId,
        agentTitles,
    );
    // The task whose own chat is open, which heads its own new-thread page
    // while it is a draft and wears its privacy in its header after.
    const openTask =
        openGroup === undefined || props.chatId === undefined
            ? undefined
            : tasksOpenable(workspace.list).find(
                  (task) =>
                      task.workspaceId === openGroup.id && task.conversation.id === props.chatId,
              );
    // The timer the reader chose for it here, or none when it has no timer.
    const openTaskSelfDestruct =
        openTask?.selfDestructChoice ??
        (openTask?.selfDestructAt === undefined ? "off" : undefined);
    const openTaskPrivateBar =
        openTask !== undefined &&
        openTask.private === true &&
        openTask.draft !== true &&
        workspace.privateTasksSupported === true ? (
            <HappyAgentPrivateTaskBar
                {...(availability.online ? {} : { disabled: true })}
                onDelete={() => void props.workspace.taskDelete(openTask.id).catch(() => undefined)}
                onSelfDestructChange={(choice) =>
                    props.workspace.taskSelfDestructUpdate(openTask.id, choice)
                }
                {...(openTaskSelfDestruct === undefined
                    ? {}
                    : { selfDestruct: openTaskSelfDestruct })}
                selfDestructAt={openTask.selfDestructAt ?? null}
            />
        ) : undefined;
    // A draft chooses who can read it in the header, beside the side pane's
    // toggle: Shared or Private.
    const openTaskAudience =
        openTask !== undefined &&
        openTask.draft === true &&
        workspace.privateTasksSupported === true ? (
            <TaskAudienceSwitch
                {...(availability.online ? {} : { disabled: true })}
                onChange={(value) =>
                    props.workspace.taskPrivateUpdate(openTask.id, value === "private")
                }
                value={openTask.private === true ? "private" : "shared"}
            />
        ) : undefined;
    // A draft thread is a New Tab while the window gives it one. What it turns
    // into takes its place: the destination opens, and the draft, if nothing
    // was written in it, is discarded, which takes it out of the sidebar and
    // out of this window's history wherever it stood, pinned or not.
    const newTabHost = openTask?.draft === true ? props.newTab : undefined;
    const newTabLeave = (go: () => void) => {
        go();
        const current = props.workspace.get().conversation;
        const written = current.type === "ready" && current.value.composer.get().text.trim() !== "";
        if (openTask && !written && happyAgentOnline())
            void props.workspace.taskArchive(openTask.id).catch(() => undefined);
    };
    const newTabMessagingRefusal =
        newTabMessaging.status === "unavailable" || newTabHost === undefined
            ? t().app.newTabFlow.notOnServer
            : undefined;
    const newTabPicker: NewTabPickerProps | undefined = newTabHost
        ? {
              kind: newTabMessagingRefusal === undefined ? newTab.kind : "thread",
              onKindChange: (kind) => newTabStore.kindUpdate(kind),
              ...(newTabMessagingRefusal === undefined
                  ? {}
                  : { messagingUnavailable: newTabMessagingRefusal }),
              // Six places in two rows. One this window cannot open stays,
              // dimmed, so the rows keep their shape.
              goTo: (
                  [
                      [
                          "spaces",
                          t().app.spaces.spaces,
                          t().app.newTabFlow.spacesDetail,
                          "space",
                          "magic-wand",
                          newTabHost.onSpacesOpen,
                      ],
                      [
                          "plugins",
                          t().app.newTabFlow.pluginsLabel,
                          t().app.newTabFlow.pluginsDetail,
                          "plugin",
                          "sparkles",
                          newTabHost.onPluginsOpen,
                      ],
                      [
                          "automations",
                          t().app.automata.automations,
                          t().app.newTabFlow.automationsDetail,
                          "zap",
                          "owl",
                          newTabHost.onAutomationsOpen,
                      ],
                      [
                          "widgets",
                          t().app.widgetsHost.rowLabel,
                          t().app.newTabFlow.widgetsDetail,
                          "widget",
                          "tickets",
                          newTabHost.onWidgetsOpen,
                      ],
                      [
                          "artifacts",
                          t().app.rows.artifacts,
                          t().app.newTabFlow.artifactsDetail,
                          "doc",
                          "cloud-variation",
                          newTabHost.onArtifactsOpen,
                      ],
                      [
                          "activity",
                          t().app.rows.activity,
                          t().app.newTabFlow.activityDetail,
                          "feed",
                          "llama",
                          newTabHost.onActivityOpen,
                      ],
                      [
                          "handbook",
                          t().app.handbook.handbook,
                          t().app.newTabFlow.handbookDetail,
                          "book",
                          "seedling",
                          newTabHost.onHandbookOpen,
                      ],
                      [
                          "memory",
                          t().app.rows.memory,
                          t().app.newTabFlow.memoryDetail,
                          "memory",
                          "tree",
                          newTabHost.onMemoryOpen,
                      ],
                      [
                          "files",
                          t().app.rows.files,
                          t().app.newTabFlow.filesDetail,
                          "vault",
                          "closed-lock",
                          newTabHost.onFilesOpen,
                      ],
                  ] as const
              ).map(([id, label, detail, icon, animation, open]) => ({
                  id,
                  label,
                  detail,
                  icon,
                  animation,
                  ...(open ? {} : { unavailable: t().app.newTabFlow.notOnServer }),
                  onOpen: () => {
                      if (open) newTabLeave(open);
                  },
              })),
              channel: newTabChannelFinder(newTab, newTabMessaging, newTabStore),
              dm: newTabDmFinder(newTab, newTabMessaging, newTabStore),
          }
        : undefined;
    const newTabTarget = newTabTargetLabel(newTab, newTabMessaging);
    const newTabComposer: ComposerOverride | undefined =
        newTabHost && newTabPicker && newTabPicker.kind !== "thread"
            ? {
                  placeholder:
                      newTabTarget.value === undefined
                          ? t().app.newTabFlow.writeMessage
                          : t().app.newTabFlow.messageTo({ target: newTabTarget.value }),
                  footer: (
                      <ComposerFooterBar
                          leading={
                              <NewTabComposerTarget
                                  label={
                                      newTabPicker.kind === "channel"
                                          ? t().app.newTabFlow.in
                                          : t().app.newTabFlow.to
                                  }
                                  placeholder={
                                      newTabPicker.kind === "channel"
                                          ? t().app.newTabFlow.pickChannelAbove
                                          : t().app.newTabFlow.pickSomeoneAbove
                                  }
                                  {...(newTabTarget.value === undefined
                                      ? {}
                                      : {
                                            value: newTabTarget.value,
                                            onClear: () =>
                                                newTabPicker.kind === "channel"
                                                    ? newTabStore.channelTargetUpdate(undefined)
                                                    : newTabStore.dmTargetUpdate(undefined),
                                        })}
                                  {...(newTabTarget.isNew ? { isNew: true } : {})}
                              />
                          }
                          {...(newTab.failure
                              ? { note: newTab.failure.message }
                              : newTab.sending
                                ? { note: t().app.newTabFlow.sending }
                                : newTabTarget.isNew
                                  ? { note: t().app.newTabFlow.sendingCreatesChannel }
                                  : {})}
                      />
                  ),
                  submitDisabled: newTabTarget.value === undefined || newTab.sending,
                  onSend: (text) => {
                      if (text.trim() === "" || openTask === undefined) return;
                      void newTabStore
                          .messageSend(text, {
                              messaging: newTabHost.messaging,
                              channel: newTabHost.messagingChannel,
                          })
                          .then(
                              (channelId) => {
                                  // The words went to the channel; the draft
                                  // they were written in is let go with it.
                                  const current = props.workspace.get().conversation;
                                  if (current.type === "ready")
                                      props.workspace.composerTextUpdate(
                                          current.value.composer.get().scopeId,
                                          "",
                                      );
                                  newTabLeave(() => newTabHost.onChannelOpen(channelId));
                              },
                              () => undefined,
                          );
                  },
              }
            : undefined;
    // The open chat and every subtask under it: the checkouts any of them
    // works in are this task's, and Changes lists each of them.
    const taskTree =
        props.chatId === undefined
            ? undefined
            : happyAgentSubtaskTree(
                  [...workspace.list.bots, ...tasksOpenable(workspace.list)],
                  props.chatId,
              );
    const taskAgentIds = taskTree?.agentIds ?? (props.chatId === undefined ? [] : [props.chatId]);
    // The client hands back the same store for as long as the tree is the same.
    const taskCheckoutsStore =
        taskAgentIds.length === 0 ? undefined : props.taskCheckoutsOf?.(taskAgentIds);
    const taskCheckouts = useSyncExternalStore(
        taskCheckoutsStore?.subscribe ?? checkoutsSubscribeNoop,
        taskCheckoutsStore?.get ?? checkoutsNoop,
        taskCheckoutsStore?.get ?? checkoutsNoop,
    );
    // Finder is offered where the host can hand a path to it: a remote Happy
    // Agent's host lists no applications, because its files are not on this Mac.
    const fileReveal: FileReveal | undefined =
        openGroup && workspace.openInTargets.some((target) => target.id === "finder")
            ? {
                  path: (path) => props.workspace.fileReveal(openGroup.id, path),
                  link: (link) => props.workspace.fileLinkReveal(link),
              }
            : undefined;
    /** Reveals into the workspace a file tab reads, which a linked file names itself. */
    const fileTabReveal = (file: HappyAgentFileTabSnapshot): FileReveal | undefined =>
        fileReveal && {
            path: (path) => props.workspace.fileReveal(file.groupId, path),
            link: fileReveal.link,
        };
    // Any file a workspace reads can be saved, wherever it is named: the whole
    // file, read as bytes the way its preview reads it. A failure to read it is
    // put up by the store under the file's name.
    // The address is handed over still on its way, so the save dialog opens
    // while the click still allows it.
    const fileSave = (groupId: HappyAgentGroupId, path: string): void => {
        void fileDownload(path, {
            type: "url",
            url: props.workspace.fileDownloadUrl(groupId, path),
        }).catch(() => undefined);
    };
    const fileLinkSave = (link: HappyAgentFileLink): void => {
        void fileDownload(link.path, {
            type: "url",
            url: props.workspace.fileLinkDownloadUrl(link),
        }).catch(() => undefined);
    };
    const fileSaveHost: FileDownload | undefined = openGroup && {
        path: (path) => fileSave(openGroup.id, path),
        link: fileLinkSave,
    };
    /** Saves from the workspace a file tab reads, which a linked file names itself. */
    const fileTabSave = (file: HappyAgentFileTabSnapshot): FileDownload => ({
        path: (path) => fileSave(file.groupId, path),
        link: fileLinkSave,
    });
    // Where this machine's artifacts can have been made, as the list names it.
    const artifactPlaces: HappyAgentArtifactPlaces = {
        bots: workspace.list.bots,
        projects: rows,
        tasks: workspace.list.tasks,
    };
    // A bot and each subtask are separate single-chat destinations, even when
    // they share a workspace. Only the root bot gets bot-specific content.
    const openBot = workspace.list.bots.find(
        (bot) => bot.conversation.id === openGroup?.singleConversationId,
    );
    // Whether another session may be added here. A workspace whose checkout is
    // still being prepared already has the one it was made with and can take no
    // second: Happy Agent does not queue an agent against a checkout that is not there,
    // so the control is disabled until it arrives rather than offering a tab
    // that could not open.
    const sessionCreateAvailable =
        openGroup?.create !== undefined &&
        // A bot has exactly one conversation and can never have a second, so
        // the control that would start one is not offered here at all.
        openGroup.singleConversationId === undefined &&
        // A window for one conversation starts no other.
        !props.chatWindow &&
        connectionRefusal === undefined &&
        openGroupChatRefusal === undefined &&
        workspaceLifecyclePhase(openGroup.lifecycle) !== "creating";
    // The worktree phase this screen has to say something about. `ready` and a
    // project both leave it absent: there is nothing to interrupt the reader
    // with when the place they are looking at is simply there.
    const openGroupPhase = workspaceLifecyclePhase(openGroup?.lifecycle);
    // Whether that phase is the whole screen rather than a lane over it. It is,
    // and only is, when nothing has ever run here and nothing ever can: an empty
    // workspace that failed, was refused, or has lost its folder has no composer
    // worth drawing. One that is merely being prepared does — it takes chats
    // already — so the phase goes in the lane above it instead.
    const openGroupNotice =
        openGroup !== undefined &&
        openGroup.conversations.length === 0 &&
        openGroupPhase !== undefined &&
        !access.canConverse;
    const workspaceComposerNotice =
        openGroup !== undefined && openGroupPhase !== undefined && openGroupPhase !== "creating"
            ? workspaceLifecycleNoticeLines({
                  name: openGroup.name,
                  phase: openGroupPhase,
                  ...(openGroup.lifecycle?.phase === "failed" &&
                  openGroup.lifecycle.reason !== undefined
                      ? { detail: openGroup.lifecycle.reason }
                      : {}),
                  ...(openGroup.path ? { path: openGroup.path } : {}),
              })
            : undefined;
    // The one phase that takes the body of the first chat rather than a strip
    // above it. A workspace is addressed the instant it is asked for, so this is
    // the screen the reader lands on straight after clicking: the checkout being
    // prepared is the only thing happening here, so it is the only thing shown,
    // with the composer still live underneath it. Every control that would act
    // on a directory that is not there yet is withheld for the same reason —
    // there is nothing behind them to act on until the checkout arrives.
    const openGroupPreparing = openGroupPhase === "creating";
    // Whether there is a checkout here to read at all: not while it is being
    // prepared. Every control that reads the checkout keys off this one fact.
    const checkoutClosed = openGroupPreparing;
    const panelCloseTarget = checkoutClosed ? undefined : panelCloseTargetFind(panel);
    // The address the reader was sent to when a creation was accepted locally
    // and then refused. There is no row at it any more — happy-agent-connect withdrew
    // the one it had predicted — so the address answers for itself here rather
    // than falling through to "no project open".
    const refusedCreate =
        openGroup === undefined && props.groupId !== undefined
            ? workspace.list.worktreeCreateFailures.get(props.groupId as HappyAgentWorktreeId)
            : undefined;
    // A cloud task's window keeps the reader's own layout, on this machine:
    // tabs in a main pane and an optional side pane, and each subtask's window
    // keeps its own.
    // The workspace says whose is drawn: the task's while its own chat is the
    // one open, a subtask's while that subtask's chat is opened on its own. A
    // bot and every local project keep the strip and the panel as they were.
    const layoutOwner = openGroup === undefined ? undefined : workspace.layoutOwner;
    const layoutTask = layoutOwner && happyAgentLayoutOwnerEntry(layoutOwner);
    // The agent whose chat always stays in the layout: the task's or the subtask's.
    const taskOwnAgentId = layoutTask?.conversation.id as HappyAgentSessionId | undefined;
    // The owner's subtasks, each with the folder it works in.
    const taskSubtasks = happyAgentBotSubtasks(layoutTask ? [layoutTask] : []);
    const taskSubtaskOf = (agentId: HappyAgentSessionId | undefined) =>
        taskSubtasks.find((subtask) => subtask.conversation.id === agentId);
    /**
     * The folder an agent of the task's tree reads its files from. A subtask
     * shares its task's group but works in a folder of its own, named by its
     * agent's ID, as is the open subtask's own; only the task's agent has the
     * task's.
     */
    const taskAgentFolder = (agentId: string): HappyAgentGroupId =>
        layoutOwner?.kind === "task" && agentId === taskOwnAgentId
            ? layoutOwner.task.workspaceId
            : (agentId as HappyAgentGroupId);
    // A cloud task shows its files as shared tabs, so it keeps no file tabs
    // of this viewer's own in main.
    const groupFileTabs =
        openGroup && layoutTask === undefined
            ? workspace.fileTabs.filter(
                  (tab) => tab.groupId === openGroup.id && tab.placement === "main",
              )
            : [];
    // The checkout's whole change, where the reader has it open. It is one per
    // checkout, so the addressed group names it outright rather than the strip
    // being searched for it.
    const openReview = openGroup ? workspace.reviews.get(openGroup.id) : undefined;
    const activeReview = openReview?.id === workspace.activeMainViewId ? openReview : undefined;
    const activeFile = groupFileTabs.find((tab) => tab.id === workspace.activeMainViewId);
    const displayedFileTab = groupFileTabs.find((tab) => tab.id === workspace.displayedMainViewId);
    const displayedFile =
        displayedFileTab?.displayedDocument === undefined
            ? displayedFileTab
            : {
                  ...displayedFileTab,
                  kind: displayedFileTab.displayedKind ?? displayedFileTab.kind,
                  path: displayedFileTab.displayedPath ?? displayedFileTab.path,
                  document: {
                      type: "ready" as const,
                      value: displayedFileTab.displayedDocument,
                  },
              };
    const pendingFile =
        activeFile &&
        (workspace.displayedMainViewId !== activeFile.id ||
            (activeFile.displayedPresentationId !== activeFile.presentationId &&
                (activeFile.document.type !== "ready" ||
                    activeFile.document.value !== activeFile.displayedDocument)))
            ? activeFile
            : undefined;
    // Terminals, pages, and artifacts the reader moved out of the panel. They
    // belong to the addressed group the way the panel does, so they are listed
    // and drawn here only while that group is the one open.
    const mainTools = openGroup ? toolTabsPlaced(panel, "main") : [];
    // An artifact moved here is named by the same live title as everywhere else.
    const artifactTitlesStore = props.artifacts?.titles() ?? artifactTitlesStoreNoop;
    const artifactTitles = useSyncExternalStore(
        artifactTitlesStore.subscribe,
        artifactTitlesStore.get,
        artifactTitlesStore.get,
    );
    // The people a document names, read through one subscription as the
    // transcript's are.
    const peopleStore = props.artifacts?.people();
    useSyncExternalStore(
        peopleStore?.subscribe ?? peopleSubscribeNoop,
        peopleStore?.get ?? peopleNoop,
        peopleStore?.get ?? peopleNoop,
    );
    const activeMainTool = mainTools.find((tab) => tab.id === workspace.activeMainViewId);
    const displayedMainTool = mainTools.find((tab) => tab.id === workspace.displayedMainViewId);
    // Whether the main pane draws the conversation, which is also when the
    // reader counts as looking at the session.
    const mainConversationDisplayed =
        !displayedMainTool && activeReview === undefined && displayedFile === undefined;
    const openInRecent = workspace.openInRecent;
    const conversation = workspace.conversation;
    // The messages pinned in the chat main shows, on a server that keeps them.
    const chatPinsStore =
        props.chatId === undefined
            ? undefined
            : props.workspace.messagePins(props.chatId as HappyAgentSessionId);
    const chatPins = useSyncExternalStore(
        chatPinsStore?.subscribe ?? PINS_SUBSCRIBE_NONE,
        chatPinsStore?.get ?? pinsNone,
        chatPinsStore?.get ?? pinsNone,
    );
    // A chat that belongs to another session rather than to this group's strip.
    // The state says so outright — the host gives such a session no place in an
    // order — because the alternatives all lie at the moment it matters: a
    // session is addressed the instant it is named, so it is legitimately
    // missing from the rows for a moment after the reader creates it, and
    // reading that absence as delegation locked them out of their own new chat
    // and put someone else's name on it.
    const detachedConversationId =
        workspace.conversationDelegated && props.chatId ? props.chatId : undefined;
    const detachedConversation =
        detachedConversationId && conversation.type === "ready" ? conversation.value : undefined;
    const detachedConversationTab: TabItem | undefined = detachedConversationId
        ? {
              id: detachedConversationId,
              // Child chats identify themselves by their title, not a generated face.
              label: detachedConversation?.title ?? t().app.references.untitled,
              labelShimmer: props.titleShimmerEnabled,
              ...(detachedConversation !== undefined &&
              happyAgentConversationWorking(detachedConversation)
                  ? { busy: true }
                  : {}),
          }
        : undefined;
    // Sessions without a list position are delegated children. They remain
    // readable by id, but their runner owns their input and configuration.
    // A workspace that cannot take a chat cannot take a message into an old
    // conversation either: the session is pointed at a checkout that will never
    // be usable, so what it read before stays readable and its input closes with
    // the reason it closed for. A checkout merely still being prepared is not
    // that: Happy Agent holds the message until the directory arrives, so the input
    // stays open and the reader can keep writing.
    const conversationReadOnly =
        detachedConversationId !== undefined || openGroupChatRefusal !== undefined;
    const conversationReadOnlyReason =
        detachedConversationId !== undefined
            ? conversationLockedNotice(detachedConversation?.title)
            : openGroupChatRefusal;
    // Stopping is not writing. An unusable checkout still has whatever was
    // already running in it, and leaving the reader unable to end that would be
    // work they can see, cannot write to, and cannot stop either.
    const conversationCanAbort =
        availability.online && detachedConversationId === undefined && access.canAbort;
    // Child agents expose one chat, even when they share a checkout. Files and
    // tools can still sit beside that pinned conversation.
    const groupTabs: TabItem[] = [
        ...botTabPin(
            tabsOrdered(
                openGroup
                    ? [
                          ...(detachedConversationTab
                              ? [detachedConversationTab]
                              : sessionTabs(
                                    openGroup,
                                    props.titleShimmerEnabled,
                                    openGroup.singleConversationId !== undefined,
                                    openTask?.draft === true ? openTask.conversation.id : undefined,
                                ).filter((tab) => !props.chatWindow || tab.id === props.chatId)
                          )
                              .map((tab) =>
                                  availability.online ? tab : { ...tab, closable: false },
                              )
                              .map((tab) =>
                                  tab.id === props.voiceFocusSessionId
                                      ? { ...tab, voiceFocus: true }
                                      : tab,
                              ),
                          // The strip holds only chats and files.
                          ...groupFileTabs.map(fileTabItem),
                      ]
                    : [],
                workspace.tabOrder,
            ),
            detachedConversationId ?? openGroup?.singleConversationId,
        ),
    ];
    const taskPanes: TaskPanes | undefined =
        layoutTask && taskOwnAgentId
            ? taskPanesOf(layoutTask.layout ?? null, taskOwnAgentId)
            : undefined;
    /**
     * Makes one change to the reader's layout of the task's window, drawn
     * here at once and kept on this machine.
     * The layout is read at the moment of the gesture rather than from this
     * render, so two quick changes build on each other.
     */
    const taskLayoutChange = (
        change: (
            stored: HappyAgentTaskLayout | null,
            ownAgentId: HappyAgentSessionId,
        ) => HappyAgentTaskLayout | null,
    ) => {
        const owner = props.workspace.get().layoutOwner;
        if (owner === undefined || taskOwnAgentId === undefined) return;
        const current = happyAgentLayoutOwnerEntry(owner);
        if (current.conversation.id !== taskOwnAgentId || current.layout === undefined) return;
        const next = change(current.layout, taskOwnAgentId);
        if (owner.kind === "task") props.workspace.taskLayoutUpdate(owner.task.id, next);
        else props.workspace.subtaskLayoutUpdate(taskOwnAgentId, next);
    };
    // Which tab the side pane shows. A view of this window's own, which the
    // layout does not hold, stands in front of the layout's `active` until a
    // layout tab is chosen again. Main is the task's own chat.
    const taskSide = panel.taskSide?.owner === taskOwnAgentId ? panel.taskSide : undefined;
    const taskSideLocal =
        taskSide?.front === "local" &&
        !taskPanelViewHidden(panel.activeViewId, workspace.panelFile);
    const taskSideFront =
        taskPanes?.side === undefined || taskSideLocal || taskSide?.front !== "shared"
            ? undefined
            : taskPanes.side.tabs.find((tab) => tab.id === taskPanes.side!.active);
    const taskSideShown =
        taskPanes !== undefined &&
        (taskSide?.shown ?? (taskPanes.side !== undefined && !taskPanes.sideCollapsed));
    // A document a new tab asked for in this conversation, which the Happy
    // Agent refused: said on the new tab, which still offers it again.
    const refusedDocument = creation.refused;
    const startRefused: BrowserStartRefusal | undefined =
        refusedDocument !== null &&
        refusedDocument.agentId !== undefined &&
        refusedDocument.agentId === (taskPanes !== undefined ? taskOwnAgentId : props.chatId)
            ? {
                  title: t().app.view.couldNotMakeADocument,
                  message: refusedDocument.error.message,
                  onDismiss: () => creationStore?.refusedDismiss(),
              }
            : undefined;
    const taskSideLocalClear = () => {
        props.workspace.panel.taskSideSharedSelect();
    };
    /** What is started from the new tab takes its place; from Activity it joins the strip. */
    const taskStartReplace = () => {
        if (props.workspace.panel.get().taskSide?.front === "start")
            props.workspace.panel.taskSideStartClose();
    };
    /** Whether a tab is one of the side pane's shared tabs. */
    const taskSideHas = (tabId: HappyAgentTaskLayoutTabId): boolean =>
        taskPanes?.side?.tabs.some((tab) => tab.id === tabId) === true;
    /** Brings a side tab to the front, over this window's own views. */
    const taskTabSelect = (tabId: HappyAgentTaskLayoutTabId) => {
        if (!taskSideHas(tabId)) return;
        taskLayoutChange((stored, own) =>
            happyAgentTaskLayoutSideCollapsedSet(
                happyAgentTaskLayoutTabSelect(stored, own, tabId),
                own,
                false,
            ),
        );
        taskSideLocalClear();
    };
    const taskTabClose = (tabId: HappyAgentTaskLayoutTabId) => {
        if (!taskSideHas(tabId)) return;
        taskLayoutChange((stored, own) => happyAgentTaskLayoutTabClose(stored, own, tabId));
        sideFocusRepair();
    };
    /**
     * Whether the side pane is on screen, read from the stores at the moment
     * of asking rather than from this render, so a change made a moment ago
     * is counted.
     */
    const sideShownNow = (): boolean => {
        const now = props.workspace.get();
        const panelNow = props.workspace.panel.get();
        const owner = now.layoutOwner;
        if (owner === undefined || now.address.groupId === undefined) return panelNow.open;
        return panelNow.taskSide?.shown === true;
    };
    /** A side pane folded or emptied takes its focus entry with it. */
    const sideFocusRepair = () => {
        if (!sideShownNow()) placeStore.sideGone();
    };
    // While this workspace is on screen it answers whether a place the
    // window's Back or Forward would land on is still here: a side pane that
    // was folded, or a peek of something deleted since, is stepped over, and
    // a peek of an artifact deleted while it is behind or ahead goes then.
    useDisposableLease(openGroup?.id, () => {
        const probe = placeStore.placeProbe((inner) => {
            if (inner.kind === "side") return sideShownNow();
            if (inner.target.kind !== "artifact") return true;
            const held = artifactTitlesStore.get().get(inner.target.artifactId);
            return !(
                held?.type === "missing" ||
                (held?.type === "ready" && held.status === "deleted")
            );
        });
        const titlesUnsubscribe = artifactTitlesStore.subscribe(() => placeStore.placesCheck());
        return {
            [Symbol.dispose]() {
                titlesUnsubscribe();
                probe[Symbol.dispose]();
            },
        };
    });
    /**
     * Moves a side tab to `index` among the side's shared tabs. A drag only
     * rearranges the strip: whatever was in front stays in front.
     */
    const taskTabMove = (tabId: HappyAgentTaskLayoutTabId, index: number) => {
        if (!taskSideHas(tabId)) return;
        taskLayoutChange((stored, own) => happyAgentTaskLayoutTabMove(stored, own, tabId, index));
    };
    /**
     * Opens something as a shared tab in the side pane, or brings it forward
     * where it is open. Main is the task's own chat, and nothing else opens there.
     */
    const taskTabOpen = (opened: HappyAgentTaskLayoutTabOpen) => {
        if (props.workspace.panel.get().taskSide?.owner !== taskOwnAgentId) return;
        taskLayoutChange((stored, own) => {
            const size = props.workspace.panel.get().taskSide?.size;
            const next = happyAgentTaskLayoutTabOpen(stored, own, opened);
            // Carry a width set on the empty pane into its first real split.
            return stored?.kind !== "split" && next?.kind === "split" && size !== undefined
                ? happyAgentTaskLayoutSizeSet(next, own, size)
                : next;
        });
        taskSideLocalClear();
    };
    /** A side tab by its id. */
    const taskTabFind = (tabId: HappyAgentTaskLayoutTabId): HappyAgentTaskLayoutTab | undefined =>
        taskPanes?.side?.tabs.find((tab) => tab.id === tabId);
    /**
     * What a shared tab's menu offers, in its context menu and behind its
     * pane's ⋯ alike: a file's other sensible views and its place in Files,
     * then close.
     */
    const taskTabMenuItems = (tabId: HappyAgentTaskLayoutTabId): MenuItem[] => {
        const tab = taskTabFind(tabId);
        if (tab === undefined) return [];
        const items: MenuItem[] = [];
        if (tab.kind === "file") {
            const natural = fileTabKind(tab.path);
            // A media file has one view. Text has itself and its changes, where
            // it has some; a page also has its source.
            const changed =
                tab.agentId !== taskOwnAgentId ||
                panelChanges.some(
                    (change) => change.path === tab.path || change.displayPath === tab.path,
                );
            const views: HappyAgentFileTabKind[] =
                natural === "media"
                    ? []
                    : [
                          natural,
                          ...(natural === "document" ? (["file"] as const) : []),
                          ...(changed ? (["diff"] as const) : []),
                      ];
            for (const view of views)
                if (view !== tab.view)
                    items.push({
                        kind: "item",
                        id: `${TASK_TAB_MENU_VIEW}${view}`,
                        label:
                            view === "file" && natural === "document"
                                ? t().app.tabs.showSource
                                : taskTabViewLabel(view),
                    });
            if (tab.agentId === taskOwnAgentId) items.push(taskTabMenuRevealFilesItem());
        }
        if (!(tab.kind === "chat" && tab.agentId === taskOwnAgentId)) {
            if (items.length > 0) items.push({ kind: "separator" });
            items.push(taskTabMenuCloseItem());
        }
        return items;
    };
    /** Acts on a row of a shared tab's menu; see `taskTabMenuItems`. */
    const taskTabMenuSelect = (tabId: HappyAgentTaskLayoutTabId, itemId: string) => {
        const tab = taskTabFind(tabId);
        if (tab === undefined) return;
        if (itemId === taskTabMenuCloseItem().id) taskTabClose(tabId);
        else if (tab.kind === "file" && itemId.startsWith(TASK_TAB_MENU_VIEW))
            taskTabOpen({
                kind: "file",
                agentId: tab.agentId,
                path: tab.path,
                view: itemId.slice(TASK_TAB_MENU_VIEW.length) as HappyAgentFileTabKind,
            });
        else if (tab.kind === "file" && itemId === taskTabMenuRevealFilesItem().id) {
            // Files opens on every file, its folders open down to this one,
            // which it marks for this viewer.
            if (openGroup) props.workspace.fileScopeUpdate(openGroup.id, "all");
            const parts = tab.path.split("/");
            for (let end = 1; end < parts.length; end += 1)
                props.workspace.fileTreeExpandedUpdate(parts.slice(0, end).join("/"), true);
            props.workspace.panel.filesRevealPathSet(tab.path);
            taskTabOpen({ kind: "files", agentId: tab.agentId });
        }
    };
    /**
     * The side pane's own controls over its top edge, acting on the tab in
     * front: its menu, then close at the pane's very edge.
     */
    const taskPaneMenu = (front: HappyAgentTaskLayoutTab): MenuItem[] =>
        taskTabMenuItems(front.id).filter(
            (item) => !(item.kind === "item" && item.id === taskTabMenuCloseItem().id),
        );
    /**
     * What a right click on the band of the side pane with one tab offers:
     * the rows of the pane's ⋯, acting on that tab.
     */
    const taskPaneBandMenu = (front: HappyAgentTaskLayoutTab) => ({
        items: taskPaneMenu(front),
        onSelect: (itemId: string) => taskTabMenuSelect(front.id, itemId),
    });
    /**
     * What the side pane adds to the header of the tab in front of it: the
     * pane's menu rows, and its close, which the task's own chat never has.
     */
    const taskPaneHeaderChrome = (
        front: HappyAgentTaskLayoutTab,
        layout: PaneHeaderChrome["layout"],
    ): PaneHeaderChrome => {
        const own = front.kind === "chat" && front.agentId === taskOwnAgentId;
        return {
            layout,
            menu: taskPaneMenu(front),
            onMenuSelect: (itemId) => taskTabMenuSelect(front.id, itemId),
            ...(own
                ? {}
                : {
                      onClose: () => taskTabClose(front.id),
                      closeLabel: t().app.tabs.close,
                      closeShortcut: APP_SHORTCUTS.tabClose,
                  }),
        };
    };
    // Opening an artifact beside the chat opens it as a shared tab.
    const taskArtifactBeside =
        taskPanes === undefined
            ? undefined
            : (artifactId: HappyAgentArtifactId, version?: number) =>
                  taskTabOpen({ kind: "artifact", artifactId, version: version ?? null });
    /**
     * Shows a file of the task's tree as a layout tab in the side pane: the
     * one way a cloud task shows a file. False where this is not
     * a cloud task, or the file is not one of its tree a tab can name.
     */
    const taskFileShow = (
        groupId: HappyAgentGroupId,
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): boolean =>
        taskPanes !== undefined &&
        props.chatId !== undefined &&
        props.workspace.taskFileOpen(
            props.chatId as HappyAgentSessionId,
            groupId,
            path,
            kind,
            selection,
        );
    /** The folder a file link names within the task's tree, if it names one. */
    const taskLinkGroup = (link: HappyAgentFileLink): HappyAgentGroupId | undefined => {
        if (layoutTask === undefined) return undefined;
        const target = link.target;
        if (target.type === "workspace") return target.workspaceId;
        if (target.agentId !== taskOwnAgentId && taskSubtaskOf(target.agentId) === undefined)
            return undefined;
        return taskAgentFolder(target.agentId);
    };
    /**
     * Follows a file link into the task's own tree, its agent's or a
     * subtask's, as a shared tab in the side pane. A file whose folder this
     * viewer cannot name still gets its tab, which says why it cannot be
     * read. False for a link anywhere else, or where this is not a task.
     */
    const taskFileLinkOpen = (link: HappyAgentFileLink): boolean => {
        const groupId = taskLinkGroup(link);
        if (
            groupId !== undefined &&
            taskFileShow(groupId, link.path, fileTabKind(link.path), link.selection)
        )
            return true;
        const target = link.target;
        if (
            taskPanes === undefined ||
            target.type !== "agent" ||
            !happyAgentTaskLayoutFilePathValid(link.path) ||
            (target.agentId !== taskOwnAgentId && taskSubtaskOf(target.agentId) === undefined)
        )
            return false;
        taskTabOpen({
            kind: "file",
            agentId: target.agentId,
            path: link.path,
            view: fileTabKind(link.path),
        });
        return true;
    };
    /**
     * Follows a file link a document or artifact carries: into the task's
     * own tree as a shared tab, anywhere else as the read-only preview beside
     * the chat, which says why where it cannot open.
     */
    const documentFileLinkOpen = (link: HappyAgentFileLink) => {
        if (!taskFileLinkOpen(link)) props.workspace.fileLinkOpen(link, fileTabKind(link.path));
    };
    /**
     * Folds the side pane away or shows it. Folding closes this window's own
     * views and folds the layout's side pane; showing unfolds the layout's, or, where the layout has none, opens the task's Files in a
     * new side pane.
     */
    const taskSideToggle = (collapsed: boolean) => {
        taskSideToggleRun(collapsed);
        sideFocusRepair();
    };
    const taskSideToggleRun = (collapsed: boolean) => {
        props.workspace.panel.taskSideShownSet(!collapsed);
        if (taskPanes?.side !== undefined)
            taskLayoutChange((stored, own) =>
                happyAgentTaskLayoutSideCollapsedSet(stored, own, collapsed),
            );
    };
    const panelToggle = () => {
        if (taskPanes === undefined) props.workspace.panel.panelToggle();
        else taskSideToggle(taskSideShown);
        sideFocusRepair();
    };
    // What the work changed: the checkout's own diff where Git keeps one, and
    // the conversation's edits where it does not, such as a task's folder.
    const floatyFromGit = (openGroup?.changes.length ?? 0) > 0;
    // The old Docker cwd is a display placeholder, so it cannot root file identity or labels.
    const conversationCwd =
        conversation.type === "ready" &&
        conversation.value.session.type === "ready" &&
        !conversation.value.session.value.cwd.startsWith("/docker/")
            ? conversation.value.session.value.cwd
            : undefined;
    const floatyEdits =
        floatyFromGit || conversation.type !== "ready"
            ? []
            : conversationEditsFileChanges(conversation.value.fileEdits, conversationCwd);
    const changeDiff =
        panel.changeViewPath === undefined || conversation.type !== "ready"
            ? undefined
            : conversationEditsFileDiff(
                  conversation.value.fileEdits,
                  panel.changeViewPath,
                  conversationCwd,
              );
    // The listing Changes shows: the checkout's own where Git keeps one, the
    // conversation's edits where it does not.
    const panelChanges: readonly HappyAgentPanelChange[] = floatyFromGit
        ? (openGroup?.changes ?? [])
        : floatyEdits.map((change) => ({
              path: change.path,
              displayPath: workspacePathRelative(change.path, conversationCwd),
              addedLines: change.added,
              deletedLines: change.deleted,
          }));
    // Every checkout the task works in, each under its own heading, where it
    // works in more than its own.
    const changesCheckouts =
        openGroup === undefined
            ? undefined
            : changesCheckoutsOf({
                  openGroup,
                  projects: rows,
                  agentIds: new Set(taskAgentIds),
                  workspaceIds: new Set(taskTree?.workspaceIds ?? []),
                  cloudCheckouts: taskCheckouts.checkouts,
                  agentFolder: (agentId) =>
                      layoutOwner === undefined && agentId === props.chatId
                          ? openGroup.id
                          : taskAgentFolder(agentId),
                  ownAgentId: props.chatId,
                  ownChanges: panelChanges,
                  ownFromGit: floatyFromGit,
                  cwd: conversationCwd,
              });
    /**
     * Opens one row of Changes. A file of another workspace takes the reader
     * there, as its place in the floaty does, with that file open and the
     * workspace's changes beside it; `pin` is a double click.
     */
    const changeRowOpen = (path: string, pin: boolean): void => {
        const target =
            workspace.fileScope === "changed" ? changesCheckouts?.targets.get(path) : undefined;
        // In a cloud task, a file of its folder opens as a shared tab beside
        // main: what the conversation's edits did to it, or the file as Git
        // has it. A double click is the same open.
        if (openGroup && taskPanes !== undefined) {
            const edits =
                target?.kind === "edits" ||
                (target === undefined && !floatyFromGit && workspace.fileScope === "changed");
            if (edits) {
                const relative = workspacePathRelative(target?.path ?? path, conversationCwd);
                if (taskFileShow(openGroup.id, relative, "diff")) return;
            } else if (target === undefined || target.kind === "open") {
                const groupId = target?.groupId ?? openGroup.id;
                const shown = target?.path ?? path;
                if (taskFileShow(groupId, shown, fileTabKind(shown))) return;
                // A path no shared tab can hold is read beside the chat, since
                // a cloud task keeps no file tabs of this viewer's own in main.
                if (happyAgentOnline())
                    props.workspace.fileReferenceOpen(groupId, shown, fileTabKind(shown));
                return;
            }
        }
        if (target?.kind === "workspace") {
            if (!happyAgentOnline()) return;
            const group = rows
                .flatMap((project) => [project, ...project.worktrees])
                .find((candidate) => candidate.id === target.groupId);
            workspaceChangesShowOnOpen(props.workspace, group);
            const kind = fileTabKind(target.path);
            if (pin) props.workspace.fileOpen(target.groupId, target.path, kind);
            props.onFileSelect(
                target.groupId,
                props.workspace.get().groupResume?.get(target.groupId) ??
                    group?.conversations[0]?.id,
                target.path,
                kind,
            );
            return;
        }
        // A file the conversation edited outside a checkout opens as
        // everything those edits did to it.
        if (
            target?.kind === "edits" ||
            (target === undefined && !floatyFromGit && workspace.fileScope === "changed")
        ) {
            props.workspace.panel.changeViewOpen(path);
            return;
        }
        if (!openGroup || !happyAgentOnline()) return;
        // A file of another agent's folder is read beside the chat, from there.
        if (target?.kind === "open" && target.groupId !== openGroup.id) {
            props.workspace.fileReferenceOpen(
                target.groupId,
                target.path,
                fileTabKind(target.path),
            );
            return;
        }
        const kind = fileTabKind(path);
        // A double click pins the preview; the address is unchanged when the
        // first click already selected this file.
        if (pin) props.workspace.fileOpen(openGroup.id, path, kind);
        props.onFileSelect(openGroup.id, props.chatId, path, kind);
    };
    // The places this chat changed files, its own first.
    const floatyOwnPlace =
        openGroup === undefined
            ? undefined
            : workFloatyOwnPlace(openGroup, rows, panelChanges, floatyFromGit);
    // A workspace the card names opens the way its sidebar row does: where it
    // was left, or on its newest chat, with its changes beside it.
    const workspaceOpen = (groupId: HappyAgentGroupId) => {
        const group = rows
            .flatMap((project) => [project, ...project.worktrees])
            .find((candidate) => candidate.id === groupId);
        workspaceChangesShowOnOpen(props.workspace, group);
        props.onChatSelect(
            groupId,
            props.workspace.get().groupResume?.get(groupId) ?? group?.conversations[0]?.id,
        );
    };
    // A task's Activity always lists its Files, which open from there, with
    // what changed counted once anything has: the count its sidebar row
    // wears, so the two never disagree. A task no listing covers counts what
    // this chat's own edits changed.
    const floatyTaskStats =
        layoutOwner === undefined
            ? undefined
            : layoutOwnerChangeStats(props.taskRepositories, layoutOwner);
    const floatyTaskTrailing: WorkFloatyRow["trailing"] =
        props.taskRepositories === undefined
            ? floatyOwnPlace?.row.trailing
            : floatyTaskStats && { type: "changes", ...floatyTaskStats };
    const floatyTaskFiles: WorkFloatyPlace | undefined =
        taskPanes === undefined || taskOwnAgentId === undefined || openGroup === undefined
            ? undefined
            : {
                  row: {
                      id: `place:${openGroup.id}`,
                      label: t().app.view.files,
                      mark: { type: "folder" },
                      ...(floatyTaskTrailing ? { trailing: floatyTaskTrailing } : {}),
                  },
              };
    const floatyPlaces: readonly WorkFloatyPlace[] = [
        ...(floatyTaskFiles ? [floatyTaskFiles] : floatyOwnPlace ? [floatyOwnPlace] : []),
        ...(props.chatId === undefined
            ? []
            : workFloatyCreatedPlaces(rows, props.chatId, openGroup?.id)),
    ];
    // What this chat has published. Read while the chat is open, since the
    // panel's Activity tab shows itself once there is any.
    const floatyArtifacts = props.onArtifactOpen ? props.artifacts : undefined;
    const floatyArtifactStore = floatyArtifacts?.panel() ?? happyAgentArtifactCatalogStoreNoop;
    const floatyArtifactContext = happyAgentArtifactChatContext(
        artifactPlaces,
        props.groupId,
        props.chatId,
    );
    useDisposableLease(
        floatyArtifacts ? artifactChatContextKey(floatyArtifactContext) : undefined,
        () => {
            floatyArtifactStore.contextApply(floatyArtifactContext);
            return { [Symbol.dispose]: () => undefined };
        },
    );
    const floatyCatalog = useSyncExternalStore(
        floatyArtifactStore.subscribe,
        floatyArtifactStore.get,
        floatyArtifactStore.get,
    );
    const floatyOutputs = workFloatyOutputs(floatyCatalog.artifacts, props.chatId);
    // What the work changed and published leads the panel's Activity tab, above
    // the session's own agents and terminals. Every row opens beside the chat,
    // which stays where it was: a place as its changes, an artifact as itself.
    // The open conversation's agent's activities, on a server that keeps them.
    const activityStore =
        props.activities?.availability() === "available" && props.chatId
            ? props.activities.agent(props.chatId)
            : undefined;
    // The open conversation's agent's previews, on a server that keeps them.
    // They open as tabs of a task's side pane, so only a task offers them.
    const previewOpen = (previewId: HappyAgentPreviewId) => {
        if (props.chatId === undefined) return;
        taskTabOpen({
            kind: "preview",
            previewId,
            agentId: props.chatId as HappyAgentSessionId,
        });
    };
    const previewStore =
        props.previews && props.chatId ? props.previews.agent(props.chatId) : undefined;
    const previewItems = useSyncExternalStore(
        previewStore?.subscribe ?? previewsNoneSubscribe,
        previewStore?.get ?? previewsNoneGet,
        previewStore?.get ?? previewsNoneGet,
    ).items;
    // Previews lead the Activity tab only while there are some to open.
    const previewsLead =
        previewStore !== undefined && taskPanes !== undefined && previewItems.length > 0;
    const activityGroupsOf = (
        store: import("happy-desktop-state").HappyAgentActivitiesAgentStore | undefined,
    ) => (
        <HappyAgentActivityGroupsSurface
            clock={props.clock}
            {...(props.onActivityAgentOpen ? { onAgentOpen: props.onActivityAgentOpen } : {})}
            {...(previewsLead && previewStore
                ? {
                      previews: (
                          <ComputerPreviewGroupSurface onOpen={previewOpen} store={previewStore} />
                      ),
                  }
                : {})}
            store={store}
            workspace={props.workspace}
        />
    );
    const workList =
        floatyPlaces.length > 0 || floatyOutputs.length > 0 ? (
            <WorkFloaty
                agents={[]}
                {...(taskPanes === undefined
                    ? {}
                    : {
                          artifactsHeading: (
                              <HappyAgentActivityHeading label={t().app.rows.artifacts} />
                          ),
                      })}
                artifacts={floatyOutputs.slice(0, FLOATY_ARTIFACTS)}
                changes={floatyPlaces.map((place) => place.row)}
                history={floatyOutputs.slice(FLOATY_ARTIFACTS)}
                onRowOpen={(id) => {
                    const place = floatyPlaces.find((candidate) => candidate.row.id === id);
                    if (place?.workspaceId !== undefined) workspaceOpen(place.workspaceId);
                    else if (place) {
                        if (openGroup && floatyOwnPlace)
                            props.workspace.fileScopeUpdate(openGroup.id, "changed");
                        if (taskOwnAgentId !== undefined && taskPanes !== undefined)
                            taskTabOpen({ kind: "files", agentId: taskOwnAgentId });
                        else props.workspace.panel.filesSelect();
                    } else if (id.startsWith(FLOATY_ARTIFACT_PREFIX)) {
                        const artifactId = id.slice(
                            FLOATY_ARTIFACT_PREFIX.length,
                        ) as HappyAgentArtifactId;
                        if (taskArtifactBeside) taskArtifactBeside(artifactId);
                        else if (props.artifacts)
                            artifactBesideOpen({
                                artifacts: props.artifacts,
                                panel: props.workspace.panel,
                                artifactId,
                            });
                        else props.workspace.panel.artifactViewOpen(artifactId);
                    }
                }}
                placement="panel"
            />
        ) : undefined;
    // Closing a tab archives the session behind it, while a file tab simply
    // closes. The close control and every context-menu sweep funnel through
    // this one routine, so a sweep behaves exactly like closing each tab by
    // hand. History is repaired before the session leaves the list. It chooses
    // the most recently visited survivor in this workspace; a requested keeper
    // or the nearest surviving session to the left is its fallback.
    const groupTabsClose = (tabIds: readonly string[], keepId?: string) => {
        const current = props.workspace.get();
        const currentRows =
            current.list.projects.type === "ready" ? current.list.projects.value : [];
        const currentGroup = openGroupFind(
            currentRows,
            current.list.bots,
            tasksOpenable(current.list),
            current.list.tasksArchived,
            current.address.groupId,
            current.address.conversationId,
        );
        if (!currentGroup) return;
        const panelNow = props.workspace.panel.get();
        const online = happyAgentOnline();
        const sessionIds = new Set(currentGroup.conversations.map((summary) => summary.id));
        const fileIds = new Set(
            current.fileTabs
                .filter((tab) => tab.groupId === currentGroup.id && tab.placement === "main")
                .map((tab) => tab.id),
        );
        const toolIds = new Set<string>(
            panelNow.tabs.filter((tab) => tab.placement === "main").map((tab) => tab.id),
        );
        const closeableIds = tabIds.filter(
            (tabId) =>
                fileIds.has(tabId) ||
                toolIds.has(tabId) ||
                (online &&
                    tabId !== currentGroup.singleConversationId &&
                    sessionIds.has(tabId as HappyAgentSessionId)),
        );
        const targets = new Set(closeableIds);
        const rest = currentGroup.conversations.filter((summary) => !targets.has(summary.id));
        const selectedSessionIndex = current.address.conversationId
            ? currentGroup.conversations.findIndex(
                  (summary) => summary.id === current.address.conversationId,
              )
            : -1;
        const leftFallbackSessionId =
            selectedSessionIndex < 1
                ? undefined
                : currentGroup.conversations
                      .slice(0, selectedSessionIndex)
                      .reverse()
                      .find((summary) => !targets.has(summary.id))?.id;
        const fallbackSessionId =
            keepId !== undefined && rest.some((summary) => summary.id === keepId)
                ? keepId
                : (leftFallbackSessionId ?? rest[0]?.id);
        let selectedHistoryRepaired = false;
        for (const tabId of closeableIds) {
            if (fileIds.has(tabId)) {
                const file = current.fileTabs.find((tab) => tab.id === tabId);
                if (file) props.onFileClose(file.groupId, file.path);
                props.workspace.fileClose(tabId);
                continue;
            }
            // A terminal or a page closes where it is drawn: it was moved here,
            // not copied, so this is the only tab it has and closing it ends
            // the shell or the page rather than sending it back.
            if (toolIds.has(tabId)) {
                props.workspace.panel.tabClose(tabId as HappyAgentPanelTabId);
                continue;
            }
            const repaired = props.onChatClose(currentGroup.id, tabId, fallbackSessionId);
            if (tabId === current.address.conversationId) selectedHistoryRepaired = repaired;
            void props.workspace
                .conversationArchive(tabId as HappyAgentSessionId)
                .catch(() => undefined);
        }
        // A router-backed window repairs and lands through its navigation stack,
        // which preserves the most recently visited survivor. Standalone
        // Blueprint composition has no history owner, so it receives the same
        // left-tab/workspace fallback directly.
        if (
            current.address.conversationId &&
            targets.has(current.address.conversationId) &&
            !selectedHistoryRepaired
        )
            props.onChatSelect(currentGroup.id, fallbackSessionId, true);
    };
    const groupTabClose = (tabId: string) => {
        // The review is one tab of one checkout, and the state knows it by that
        // checkout rather than by a strip id, so it closes by name.
        if (openReview?.id === tabId && openGroup) {
            props.workspace.reviewClose(openGroup.id);
            return;
        }
        // A detached subagent's tab is an address, not a member of the list:
        // closing it only steps back to the sessions that are listed.
        if (tabId === detachedConversationId) {
            props.onChatSelect(openGroup?.id, openGroup?.conversations[0]?.id, true);
            return;
        }
        groupTabsClose([tabId]);
    };
    const panelViewClose = (viewId: string) => {
        panelViewCloseRun(viewId);
        sideFocusRepair();
    };
    const panelViewCloseRun = (viewId: string) => {
        if (viewId === "files") props.workspace.panel.filesClose();
        else if (viewId === "activity") return;
        else if (viewId === "usage") props.workspace.usagePanelClose();
        else if (viewId === "devices") props.workspace.panel.devicesClose();
        else if (viewId === "preview") props.workspace.panel.previewClose();
        else if (viewId === "change") props.workspace.panel.changeViewClose();
        else if (viewId === "file") props.workspace.filePanelClose();
        else if (viewId === "artifact") props.workspace.panel.artifactViewClose();
        else props.workspace.panel.tabClose(viewId as HappyAgentPanelTabId);
    };
    const activeTabClose = () => {
        activeTabCloseRun();
        sideFocusRepair();
    };
    const activeTabCloseRun = () => {
        // In a task's side pane, Cmd-W closes what is in front there: the
        // layout's tab, though never the task's own chat; or the
        // view of this viewer's own that is drawn, never one hidden behind it.
        const focused = placeStore.get().focus;
        // With the peek in front, what is in front is the peek: Cmd-W closes
        // it, and nothing under it.
        if (focused === "peek") {
            placeStore.peekClose();
            return;
        }
        if (taskPanes !== undefined && focused === "side" && taskSideShown) {
            if (taskSideFront !== undefined) {
                if (!(taskSideFront.kind === "chat" && taskSideFront.agentId === taskOwnAgentId))
                    taskTabClose(taskSideFront.id);
                return;
            }
            // The new tab closes like any other; Activity is pinned.
            if (!taskSideLocal) {
                taskStartReplace();
                return;
            }
            const now = props.workspace.panel.get();
            if (!now.open) return;
            if (taskPanelViewHidden(now.activeViewId, props.workspace.get().panelFile)) return;
            if (now.activeViewId === "artifacts") return;
            panelViewClose(now.activeViewId);
            return;
        }
        // A task's layout tab in front of the side pane closes from the layout.
        // Its own chat in main is the task, and goes the way it always has.
        const sharedFront = focused === "side" && taskSideShown ? taskSideFront : undefined;
        if (
            sharedFront !== undefined &&
            !(sharedFront.kind === "chat" && sharedFront.agentId === taskOwnAgentId)
        ) {
            taskTabClose(sharedFront.id);
            return;
        }
        const target = workspaceCloseTargetFind(
            focused === "side" ? "side" : "main",
            props.workspace.panel.get(),
            checkoutClosed,
        );
        if (target.type !== "main") {
            if (target.type === "view") panelViewClose(target.viewId);
            else props.workspace.panel.panelToggle();
            // The last tab closed takes the pane with it, and the keyboard
            // returns to the selected main tab.
            if (!props.workspace.panel.get().open) {
                const layout = [
                    ...document.querySelectorAll<HTMLElement>(
                        '[data-happy-desktop-ui="task-layout"]',
                    ),
                ].find((element) => element.getClientRects().length > 0);
                const mainTab = layout?.querySelector<HTMLElement>(
                    '[data-happy-desktop-ui="task-layout-main"] [data-happy-desktop-ui="tab"][aria-selected="true"]',
                );
                mainTab?.focus();
                placeStore.sideGone();
            }
            return;
        }
        const current = props.workspace.get();
        const tabId = current.activeMainViewId ?? current.address.conversationId;
        if (props.chatWindow && (!tabId || tabId === props.chatId)) props.chatWindow.close();
        else if (tabId) tabCloseRequest(tabId);
        else if (openGroup) props.workspace.groupArchiveOpen(openGroup.id);
    };
    /**
     * One tab closed by the reader — Cmd-W, its ×, or its menu's single-tab
     * item, which all mean the same thing. A file, a tool, the review, or a
     * detached subagent simply closes. A task is left at once, as its sidebar
     * control leaves it: the reader's list loses it and it carries on for
     * everyone else; a draft has nobody else, so it is discarded. A
     * conversation nobody has written in goes at once: there is nothing in it
     * to lose. Anything else is asked about first, lightly, since an archived
     * chat can be found and revived.
     */
    const tabCloseRequest = (tabId: string) => {
        const task =
            tabId === detachedConversationId
                ? undefined
                : props.workspace
                      .get()
                      .list.tasks.find((candidate) => candidate.conversation.id === tabId);
        if (task) {
            if (!happyAgentOnline()) return;
            void (
                task.draft === true
                    ? props.workspace.taskArchive(task.id)
                    : props.workspace.taskLeave(task.id)
            ).catch(() => undefined);
            return;
        }
        // Only the open conversation's transcript is read, so a background
        // tab is never known to be empty and is asked about.
        const content = happyAgentConversationContent(
            props.workspace.get().conversation,
            tabId as HappyAgentSessionId,
        );
        const archive = conversationArchiveTargetFind(tabId);
        if (!archive) {
            groupTabClose(tabId);
            return;
        }
        if (!happyAgentOnline()) return;
        if (content !== "empty") {
            props.workspace.conversationArchiveConfirmOpen(archive);
            return;
        }
        conversationArchiveRun(archive);
    };
    /**
     * What Cmd-W archives when it lands on a conversation: a project's chat or
     * a subtask the reader may archive. Undefined for a tab it only closes — a
     * file, a tool, the review, a detached subagent — and for a bot, which
     * Cmd-W never archives. A task is left, never archived, before this is
     * asked.
     */
    const conversationArchiveTargetFind = (
        tabId: string,
    ): HappyAgentConversationArchiveConfirmSnapshot | undefined => {
        if (tabId === detachedConversationId || openReview?.id === tabId) return undefined;
        const current = props.workspace.get();
        const currentGroup = openGroupFind(
            current.list.projects.type === "ready" ? current.list.projects.value : [],
            current.list.bots,
            tasksOpenable(current.list),
            current.list.tasksArchived,
            current.address.groupId,
            current.address.conversationId,
        );
        if (!currentGroup?.conversations.some((summary) => summary.id === tabId)) return undefined;
        const conversationId = tabId as HappyAgentSessionId;
        if (currentGroup.singleConversationId === undefined)
            return { kind: "session", conversationId };
        if (currentGroup.singleConversationId !== tabId) return undefined;
        // A bot's subtask is always the reader's to archive; a task's, when
        // the task itself is.
        const inSubtasks = (roots: readonly Pick<HappyAgentTask, "subtasks">[]) =>
            happyAgentBotSubtasks(roots).some((subtask) => subtask.conversation.id === tabId);
        const archivable =
            inSubtasks(current.list.bots) ||
            current.list.tasks.some((root) => root.canArchive && inSubtasks([root]));
        return archivable ? { kind: "subtask", conversationId } : undefined;
    };
    const conversationArchiveRun = (target: HappyAgentConversationArchiveConfirmSnapshot) => {
        switch (target.kind) {
            case "session":
                groupTabsClose([target.conversationId]);
                return;
            case "subtask":
                void props.workspace.subtaskArchive(target.conversationId).catch(() => undefined);
                return;
        }
    };
    const conversationArchiveConfirmAnswer = () => {
        const target = props.workspace.get().conversationArchiveConfirm;
        props.workspace.conversationArchiveConfirmClose();
        if (target && happyAgentOnline()) conversationArchiveRun(target);
    };
    // The strip in the order it is drawn, without the detached subagent: it is
    // addressed rather than listed, so a sweep over "the tabs beside this one"
    // never reaches it.
    const sweepableTabs = groupTabs.filter((entry) => entry.id !== detachedConversationId);
    // A tab is an agent when it is one of this group's chats, or the detached
    // one; a session's id is the daemon's agent id.
    const tabAgentNoun = (tabId: string): AgentNoun =>
        agentNounOf(
            workspace.list.bots,
            [...workspace.list.tasks, ...workspace.list.tasksArchived],
            tabId,
            tabId === detachedConversationId,
        );
    const tabAgentLink = (tabId: string): string | undefined =>
        tabId === detachedConversationId ||
        openGroup?.conversations.some((summary) => summary.id === tabId)
            ? agentLink(props, tabId, tabAgentNoun(tabId))
            : undefined;
    const previewTool = previewToolFind(conversation, panel.previewEntryId);
    const previewMedia = previewMediaFind(conversation, previewTool, panel.previewMediaIndex);
    const desktop = props.platform === "desktop";

    // Whether the chat this workspace was made with is what is on screen. That
    // chat carries the checkout's phase itself, so the lane above the tab strip
    // does not: a file or a terminal open here is not that chat, and those keep
    // the lane. It is suppressed even when the chat says nothing at all — a new
    // workspace is an ordinary empty chat, and the sidebar row is already
    // showing that its checkout is being prepared.
    const preparingChatOnScreen =
        openGroupPreparing &&
        openGroup !== undefined &&
        activeMainTool === undefined &&
        activeFile === undefined;
    // Follow the displayed pane, not the selected file that may still be loading.
    // A disabled chat input still owns its notice; a file, tool, or loading chat
    // has no dock, so the workspace lane remains its fallback.
    const workspaceNoticeInComposer =
        workspaceComposerNotice !== undefined &&
        !openGroupNotice &&
        displayedMainTool === undefined &&
        activeReview === undefined &&
        displayedFile === undefined &&
        (conversation.type === "ready" ||
            (openGroup?.conversations.length === 0 && workspace.groupComposer !== undefined));
    // A workspace or project a reference names opens where the reader left it,
    // the way its sidebar row does; an agent opens on its own conversation.
    const referenceGroupOpen = (groupId: HappyAgentGroupId, agentId?: string): void =>
        props.onChatSelect(
            groupId,
            agentId ??
                workspace.groupResume.get(groupId) ??
                openGroupFind(rows, workspace.list.bots, workspace.list.tasks, [], groupId)
                    ?.conversations[0]?.id,
        );
    // The `happy://` links a document names read and open the way a message's
    // do, from the same snapshots this surface already holds.
    const documentEntities = messageReferencesCreate({
        onSpaceOpen: use(SpaceOpenContext)?.openInChat,
        instanceId: props.instanceId,
        webOrigin: props.webOrigin,
        titles: artifactTitles,
        titlesStore: artifactTitlesStore,
        ...(peopleStore ? { people: peopleStore } : {}),
        agentTitles: agentTitlesStore,
        onAgentNoAccess: () => props.workspace.agentNoAccessShow(),
        entities: messageReferenceEntities(workspace.list),
        onGroupOpen: (groupId, agentId) => {
            if (happyAgentOnline()) referenceGroupOpen(groupId, agentId);
        },
        ...(props.referenceSurfaces
            ? {
                  surfaces: {
                      names: props.referenceSurfaces.names,
                      open: (surfaceId: HappyAgentSurfaceId) => {
                          if (happyAgentOnline()) props.referenceSurfaces?.open(surfaceId);
                      },
                  },
              }
            : {}),
        ...(props.referenceHandbook ? { handbook: props.referenceHandbook } : {}),
        ...(props.artifacts
            ? {
                  onArtifactOpen: (artifactId: HappyAgentArtifactId, version?: number) =>
                      taskArtifactBeside
                          ? taskArtifactBeside(artifactId, version)
                          : artifactBesideOpen({
                                artifacts: props.artifacts!,
                                panel: props.workspace.panel,
                                artifactId,
                                ...(version === undefined ? {} : { version }),
                            }),
              }
            : {}),
    });
    const mainFileBody = (
        file: HappyAgentFileTabSnapshot,
        onClose?: () => void,
        pane?: PaneHeaderChrome,
        /** Why it is only read here, as in a peek, whatever the file allows. */
        readOnly?: string,
    ): ReactNode => (
        <FileRevealContext.Provider key={`${file.id}:${file.kind}`} value={fileTabReveal(file)}>
            <FileDownloadContext.Provider value={fileTabSave(file)}>
                <HappyAgentFileBody
                    appearance={appearance.appearance}
                    entities={documentEntities}
                    file={file}
                    {...(pane === undefined ? {} : { pane })}
                    tabNamed
                    {...(props.htmlPreview ? { htmlPreview: props.htmlPreview } : {})}
                    {...(props.mediaWindow ? { mediaWindow: props.mediaWindow } : {})}
                    mode={workspace.fileViewMode}
                    {...((change) => (change === undefined ? {} : { change }))(
                        openGroup?.id === file.groupId
                            ? openGroup.changes.find((candidate) => candidate.path === file.path)
                            : undefined,
                    )}
                    comments={workspace.fileComments.comments.filter(
                        (comment) => comment.anchor.path === file.path,
                    )}
                    {...(workspace.fileComments.draft?.anchor.path === file.path
                        ? { commentDraft: workspace.fileComments.draft }
                        : {})}
                    happyAgentOnline={happyAgentOnline}
                    onMainFileOpen={(path, kind, selection) => {
                        if (taskFileShow(file.groupId, path, kind, selection)) return;
                        // A cloud task keeps no file tabs of this viewer's own in
                        // main; what no shared tab can name is read beside it.
                        if (taskPanes !== undefined) {
                            props.workspace.fileReferenceOpen(file.groupId, path, kind, selection);
                            return;
                        }
                        // The address names the file; the region is the ask that came
                        // with it, and the tab keeps it because a file's own address is
                        // re-applied as a preview and leaves a region alone.
                        if (selection !== undefined)
                            props.workspace.fileOpen(file.groupId, path, kind, selection);
                        props.onFileSelect(file.groupId, props.chatId, path, kind);
                    }}
                    {...(onClose === undefined ? {} : { onUnavailableClose: onClose })}
                    {...(taskPanes === undefined
                        ? {}
                        : {
                              onTaskFileLinkOpen: taskFileLinkOpen,
                          })}
                    wrap={workspace.fileViewWrap}
                    {...(readOnly !== undefined
                        ? { writeRefusal: readOnly }
                        : file.linked
                          ? { writeRefusal: HAPPY_AGENT_FILE_LINK_READ_ONLY_REFUSAL }
                          : access.writeRefusal === undefined
                            ? {}
                            : { writeRefusal: access.writeRefusal })}
                    {...(connectionRefusal === undefined ? {} : { saveRefusal: connectionRefusal })}
                    workspace={props.workspace}
                />
            </FileDownloadContext.Provider>
        </FileRevealContext.Provider>
    );
    /**
     * The checkout's whole change, in one scroll — or one file of it, when the
     * change is too large for that and is read a file at a time instead.
     *
     * Only files whose two sides have been read are handed over, and the change
     * is not drawn at all until every one of them has: what is on screen does
     * not grow under the reader. Notes are the same notes the single-file diff
     * leaves — they carry their path already, so nothing here re-addresses
     * them.
     */
    const mainReviewBody = (review: HappyAgentReview): ReactNode => {
        // A change too large for one scroll is read a file at a time, so only
        // that file is drawn. The ones read either side of it are read so that
        // stepping is a step rather than a round trip, not so they are shown.
        const drawn =
            review.presentation === "one-file"
                ? review.files.filter((file) => file.path === review.activePath)
                : review.files;
        const files = drawn.flatMap((file) =>
            file.document.type === "ready"
                ? [
                      {
                          path: file.path,
                          ...(file.oldPath === undefined ? {} : { oldPath: file.oldPath }),
                          oldContent: file.document.value.oldContent,
                          newContent: file.document.value.newContent,
                          // The same two identities one file's diff gives its
                          // sides. Without them the renderer has nothing to file
                          // a tokenized result under, so every file here would
                          // be highlighted from scratch each time the stream is
                          // opened or rebuilt — and a review is many files at
                          // once, which is exactly where that is felt.
                          ...(file.document.value.oldHash === undefined
                              ? {}
                              : {
                                    oldCacheKey: `d:old:${review.groupId}:${file.document.value.oldHash}:${fileHighlightLanguageKey(file.document.value.oldPath)}`,
                                }),
                          ...(file.document.value.hash === undefined
                              ? {}
                              : {
                                    newCacheKey: `d:new:${review.groupId}:${file.document.value.hash}:${fileHighlightLanguageKey(file.path)}`,
                                }),
                      },
                  ]
                : [],
        );
        // Nothing is drawn until the whole change has been read once. A stream
        // built up file by file as the reads land is a floor that moves while
        // the reader is standing on it: the scroll slides, and the steps travel
        // to addresses that were somewhere else a moment ago. One wait, then
        // the change. After that the stream stays on screen — a file the agent
        // has since written arrives in its own place when its read lands.
        if ((review.loading && !review.drawn) || files.length === 0)
            return (
                <EmptyState
                    animation={review.loading ? "snail" : undefined}
                    description={
                        review.loading ? t().app.view.readingChanges : t().app.view.nothingChanged
                    }
                    icon="file-diff"
                    size="panel"
                    title={review.loading ? t().app.view.openingChange : t().app.view.noChanges}
                />
            );
        return (
            <ReviewStream
                appearance={appearance.appearance}
                {...(workspace.fileComments.draft === undefined
                    ? {}
                    : {
                          commentDraft: {
                              path: workspace.fileComments.draft.anchor.path,
                              lineNumber: workspace.fileComments.draft.anchor.lineNumber,
                              side: workspace.fileComments.draft.anchor.side,
                              text: workspace.fileComments.draft.text,
                          },
                      })}
                comments={workspace.fileComments.comments.map((comment) => ({
                    id: comment.id,
                    path: comment.anchor.path,
                    lineNumber: comment.anchor.lineNumber,
                    side: comment.anchor.side,
                    text: comment.text,
                    stale: comment.stale,
                }))}
                files={files}
                onCommentDraftCancel={() => props.workspace.commentDraftCancel()}
                {...(review.presentation === "one-file"
                    ? {
                          singleFile: {
                              index:
                                  review.files.findIndex(
                                      (file) => file.path === review.activePath,
                                  ) + 1,
                              onNext: () => props.workspace.reviewFileNext(review.groupId),
                              onPrevious: () => props.workspace.reviewFilePrevious(review.groupId),
                          },
                      }
                    : {})}
                // A file the checkout would not give up is named rather than
                // left out, or the review is quietly short of part of itself.
                failures={review.files
                    .filter((file) => file.document.type === "error")
                    .map((file) => file.path)}
                onFailuresRetry={() => props.workspace.reviewRetry(review.groupId)}
                total={review.files.length}
                collapsed={review.collapsed}
                viewed={review.viewed}
                onFileCollapsedToggle={(path) =>
                    props.workspace.reviewFileCollapsedToggle(review.groupId, path)
                }
                onFileViewedToggle={(path) =>
                    props.workspace.reviewFileViewedToggle(review.groupId, path)
                }
                onFilesCollapsedSet={(collapsed) =>
                    props.workspace.reviewFilesCollapsedSet(review.groupId, collapsed)
                }
                // One preference for how a diff is drawn, wherever it is drawn:
                // choosing Split here is choosing it for a single file's diff
                // too. The file face belongs to a file, not to a review, so a
                // review opened while it was chosen reads as Unified.
                view={workspace.fileViewMode === "split" ? "split" : "unified"}
                onViewChange={(view) => props.workspace.fileViewModeUpdate(view)}
                // Opening one file of a change gives it its own tab, the same
                // one the listing opens — a file is a file wherever it is
                // reached from.
                onFileOpen={(path) => {
                    if (!happyAgentOnline()) return;
                    const kind = fileTabKind(path);
                    if (taskFileShow(review.groupId, path, kind)) return;
                    props.workspace.fileOpen(review.groupId, path, kind);
                    props.onFileSelect(review.groupId, props.chatId, path, kind);
                }}
                {...(access.writeRefusal === undefined
                    ? {
                          onCommentDraftOpen: (path, lineNumber, side) => {
                              props.workspace.commentDraftOpen({ path, lineNumber, side });
                          },
                      }
                    : {})}
                onCommentDraftSubmit={() => props.workspace.commentDraftSubmit()}
                onCommentDraftUpdate={(text) => props.workspace.commentDraftUpdate(text)}
                onCommentRemove={(commentId) =>
                    props.workspace.commentRemove(commentId as HappyAgentCommentId)
                }
                onWrapChange={(wrap) => props.workspace.fileViewWrapUpdate(wrap)}
                wrap={workspace.fileViewWrap}
            />
        );
    };
    // A session the address names is drawn among the views kept for the ones
    // left before it; the group's own composer and the empty state are not.
    const openConversationView =
        openGroup !== undefined &&
        props.chatId !== undefined &&
        !(openGroup.conversations.length === 0 && workspace.groupComposer);
    const mainConversationBody =
        openGroup === undefined ? undefined : access.readRefusal !== undefined ? (
            // A place the reader has lost outright is not loaded at all: its
            // reason is the whole body, with no transcript or input under it.
            <EmptyState
                description={access.readRefusal}
                icon="shield"
                size="panel"
                title={t().app.view.conversationUnavailable}
            />
        ) : openGroup.conversations.length === 0 && workspace.groupComposer ? (
            // Files or tools are open here, but no session exists yet. The body
            // under the strip is the same composer that starts the first one.
            <HappyAgentGroupComposer
                {...chiefOfStaffNameProps(workspace.list.chiefOfStaff)}
                composer={workspace.groupComposer}
                composerNotice={workspaceComposerNotice}
                modelUsageWatch={modelUsageWatch}
                modelUses={props.modelUses}
                {...(workspace.groupSessionDraft
                    ? { draftMenus: workspace.groupSessionDraft.menus }
                    : {})}
                focusOnType
                groupId={openGroup.id}
                groupName={openGroup.name}
                happyAgentOnline={happyAgentOnline}
                {...(composerConnectionRefusal === undefined
                    ? {}
                    : { unavailable: composerConnectionRefusal })}
                {...(props.restarting ? { restarting: true } : {})}
                workspace={props.workspace}
            />
        ) : (
            <HappyAgentConversationBody
                instanceId={props.instanceId}
                webOrigin={props.webOrigin}
                {...(newTabComposer ? { composerOverride: newTabComposer } : {})}
                {...(taskArtifactBeside ? { onArtifactBeside: taskArtifactBeside } : {})}
                {...(props.onInvalidMessageReport === undefined
                    ? {}
                    : { onInvalidMessageReport: props.onInvalidMessageReport })}
                composerNotice={workspaceComposerNotice}
                modelUsageWatch={modelUsageWatch}
                modelUses={props.modelUses}
                cloudChatAccountOf={props.cloudChatAccountOf}
                cloudProviders={props.cloudProviders}
                {...(props.artifacts ? { artifacts: props.artifacts } : {})}
                referenceEntities={messageReferenceEntities(workspace.list)}
                {...chiefOfStaffNameProps(workspace.list.chiefOfStaff)}
                {...(props.referenceSurfaces ? { referenceSurfaces: props.referenceSurfaces } : {})}
                {...(props.referenceHandbook ? { referenceHandbook: props.referenceHandbook } : {})}
                {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
                onReferenceGroupOpen={referenceGroupOpen}
                activitySelected={panel.open && panel.activeViewId === "activity"}
                conversation={conversation}
                {...(workspace.fileOpenFailure === undefined
                    ? chatPins.failure !== undefined
                        ? {
                              notice: (
                                  <Banner
                                      data-testid="pin-failure"
                                      onDismiss={() => chatPinsStore?.failureDismiss()}
                                      title={t().app.messaging.pinFailed}
                                      tone="warning"
                                  >
                                      {chatPins.failure.message}
                                  </Banner>
                              ),
                          }
                        : conversation.type === "ready" && conversation.value.reactionFailure
                          ? {
                                notice: (
                                    <Banner
                                        data-testid="reaction-failure"
                                        onDismiss={() =>
                                            props.workspace.reactionFailureDismiss(
                                                conversation.value
                                                    .conversationId as HappyAgentSessionId,
                                            )
                                        }
                                        title={t().app.view.reactionFailed}
                                        tone="warning"
                                    >
                                        {conversation.value.reactionFailure.message}
                                    </Banner>
                                ),
                            }
                          : conversation.type === "ready" && conversation.value.messageUnavailable
                            ? {
                                  notice: (
                                      <Banner
                                          data-testid="message-link-unavailable"
                                          onDismiss={() =>
                                              props.workspace.messageUnavailableDismiss()
                                          }
                                          title={t().app.view.messageUnavailable}
                                          tone="warning"
                                      >
                                          {t().app.view.messageUnavailableDescription}
                                      </Banner>
                                  ),
                              }
                            : conversation.type === "ready" && conversation.value.agentNoAccess
                              ? {
                                    notice: (
                                        <Banner
                                            data-testid="agent-link-no-access"
                                            onDismiss={() => props.workspace.agentNoAccessDismiss()}
                                            title={t().app.view.agentNoAccess}
                                            tone="warning"
                                        >
                                            {t().app.view.agentNoAccessDescription}
                                        </Banner>
                                    ),
                                }
                              : {}
                    : {
                          notice: (
                              <Banner
                                  data-testid="file-reference-failure"
                                  onDismiss={() => props.workspace.fileOpenFailureDismiss()}
                                  title={t().app.view.couldNotOpen({
                                      path: workspace.fileOpenFailure.path,
                                  })}
                                  tone="warning"
                              >
                                  {workspace.fileOpenFailure.message}
                              </Banner>
                          ),
                      })}
                emptyContent={
                    openBot?.systemKey === "chief_of_staff" &&
                    conversation.type === "ready" &&
                    openBot.conversation.id === conversation.value.conversationId ? (
                        <EmptyState
                            animation="chief-of-staff"
                            description={t().app.view.chiefOfStaffDescription}
                            emphasis="prominent"
                            icon="shield"
                            size="panel"
                            title={openBot.name}
                        />
                    ) : openTask?.draft === true ? (
                        // A draft is the new thread itself: the page a task is
                        // made on heads it until its first message. A shared
                        // one offers the server's home cards under it; each
                        // starts a chat of its own.
                        <HappyAgentCreateTaskPage
                            {...(newTabPicker ? { newTab: newTabPicker } : {})}
                            {...(props.homeCards && openTask.private !== true
                                ? {
                                      homeCards: {
                                          cards: homeCards.cards,
                                          onAction: (cardId: string) => {
                                              const card = homeCards.cards.find(
                                                  (entry) => entry.id === cardId,
                                              );
                                              if (card && happyAgentOnline())
                                                  props.workspace.homeCardStart(
                                                      card.id,
                                                      card.title,
                                                  );
                                          },
                                          ...(availability.online
                                              ? {}
                                              : {
                                                    disabledReason:
                                                        availability.refusal ??
                                                        availability.message ??
                                                        t().app.view.serverAway,
                                                }),
                                      },
                                  }
                                : {})}
                            {...(workspace.privateTasksSupported === true
                                ? {
                                      privacy: {
                                          private: openTask.private === true,
                                          ...(openTaskSelfDestruct === undefined
                                              ? {}
                                              : { selfDestruct: openTaskSelfDestruct }),
                                          onSelfDestructChange: (choice) =>
                                              props.workspace.taskSelfDestructUpdate(
                                                  openTask.id,
                                                  choice,
                                              ),
                                          ...(availability.online ? {} : { disabled: true }),
                                      },
                                  }
                                : {})}
                        />
                    ) : undefined
                }
                focusOnType
                groupId={openGroup.id}
                groupName={openGroup.name}
                now={now}
                {...(connectionRefusal === undefined &&
                openGroupChatRefusal === undefined &&
                openGroup.create !== undefined
                    ? { onCreate: () => groupConversationCreate(openGroup) }
                    : {})}
                onChatSelect={props.onChatSelect}
                onFileOpen={(path, selection) => {
                    if (!happyAgentOnline() || !openGroup.create) return;
                    const target = workspacePathRelative(path, openGroup.create.cwd);
                    if (taskFileShow(openGroup.id, target, fileTabKind(target), selection)) return;
                    // A reference is a claim about the checkout, and the
                    // checkout is asked before a tab is opened on the claim.
                    props.workspace.fileReferenceOpen(
                        openGroup.id,
                        target,
                        fileTabKind(target),
                        selection,
                    );
                }}
                // A link into another agent's or workspace's folder opens a
                // read-only preview beside this conversation. It is not gated
                // on the connection here: an unreachable Happy Agent is one of
                // the reasons the notice gives, rather than a silent no-op.
                // Into the task's own tree, a link opens a shared tab; anywhere
                // else, the read-only preview beside the chat.
                onFileLinkOpen={documentFileLinkOpen}
                onLinkOpen={(url, placement) => {
                    // The side panel's browser tab is the person's own profile,
                    // never the agent's compute; the machine's browser is the
                    // host's door, and only the host knows whether it has one.
                    if (placement === "browser") props.onExternalLinkOpen(url);
                    else props.workspace.panel.browserLinkAdd(url);
                }}
                linkOpenDefault={props.linkOpenDefault}
                canAbort={conversationCanAbort}
                readOnly={conversationReadOnly}
                happyAgentOnline={happyAgentOnline}
                {...(composerConnectionRefusal === undefined
                    ? {}
                    : { unavailable: composerConnectionRefusal })}
                {...(props.restarting ? { restarting: true } : {})}
                {...(conversationReadOnlyReason === undefined
                    ? {}
                    : { readOnlyReason: conversationReadOnlyReason })}
                {...(connectionRefusal === undefined && openGroupChatRefusal === undefined
                    ? {}
                    : { writeRefusal: connectionRefusal ?? openGroupChatRefusal })}
                viewerId={props.viewerId}
                workspace={props.workspace}
            />
        );

    // The tab the main content shows over the conversation, drawn among the
    // kept views so it lives and is let go exactly as a conversation is.
    // Where this conversation's agent browses from, which its pages' bars name.
    const browserComputer =
        conversation.type === "ready"
            ? browserComputerContextOf(conversation.value.compute)
            : undefined;
    const mainToolContext: HappyAgentToolBodyContext = {
        externalOpen: props.onExternalLinkOpen,
        store: props.workspace.panel,
        browsersLive: props.workspace.browsersLive,
        browserConnectionId: props.browserConnectionId,
        pageCapture: conversationPageCapture(props.workspace),
        ...(props.browserContent ? { browserContent: props.browserContent } : {}),
        ...(browserComputer === undefined ? {} : { browserComputer }),
        ...(props.onBrowserSettingsOpen
            ? { browserSettingsOpen: props.onBrowserSettingsOpen }
            : {}),
        ...(terminalHappyAgentAvailability === undefined
            ? {}
            : {
                  happyAgentAvailability: terminalHappyAgentAvailability,
                  happyAgentAvailabilityReason: availability.message,
              }),
    };
    const mainToolView: HappyAgentMainToolView | undefined =
        displayedMainTool === undefined
            ? undefined
            : displayedMainTool.kind !== "artifact"
              ? {
                    tab: displayedMainTool,
                    content: happyAgentToolTabBody(displayedMainTool, mainToolContext),
                }
              : props.artifacts
                ? {
                      tab: displayedMainTool,
                      artifacts: props.artifacts,
                      content: (
                          <HappyAgentArtifactTabSurface
                              artifacts={props.artifacts}
                              capture={conversationPageCapture(props.workspace)}
                              onLiveOpen={(artifactId, live, title) => {
                                  // The page takes this tab's place, beside the chat.
                                  if (
                                      props.workspace.panel.artifactBrowserOpen(
                                          artifactId,
                                          live,
                                          title,
                                      )
                                  )
                                      props.workspace.panel.tabClose(displayedMainTool.id);
                              }}
                              {...(props.browserContent
                                  ? {
                                        artifactLive: artifactLiveRendererCreate(
                                            props.browserContent,
                                            props.browserConnectionId,
                                        ),
                                    }
                                  : {})}
                              entities={documentEntities}
                              onFileLinkOpen={documentFileLinkOpen}
                              {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                              places={artifactPlaces}
                              onVersionChange={(version) =>
                                  props.workspace.panel.artifactVersionUpdate(
                                      displayedMainTool.id,
                                      version,
                                  )
                              }
                              tab={displayedMainTool}
                          />
                      ),
                  }
                : {
                      tab: displayedMainTool,
                      content: (
                          <EmptyState
                              description={t().app.view.artifactsUnsupported}
                              icon="package"
                              size="panel"
                              title={t().app.view.noArtifacts}
                          />
                      ),
                  };

    // Devices reach a workspace on another machine, so only a connection the
    // host can bridge offers them, and only for the workspace that is open.
    const deviceBridgeSupport = props.workspace.deviceBridgeSupport();
    const deviceBridges =
        deviceBridgeSupport && openGroup ? props.workspace.deviceBridges(openGroup.id) : undefined;

    // The open checkout's Files view, drawn by the panel for a local project
    // and by a task's shared Files tab.
    const filesView: HappyAgentFilesViewProps = {
        changes: panelChanges,
        ...(openGroup?.changesStatus === undefined || !floatyFromGit
            ? {}
            : { changesStatus: openGroup.changesStatus }),
        ...(props.changeTiers === undefined ? {} : { changeTiers: props.changeTiers }),
        expanded: workspace.fileTreeExpanded,
        collapsed: workspace.fileTreeCollapsed,
        layout: workspace.fileLayout,
        ...(changesCheckouts === undefined ? {} : { changeSections: changesCheckouts.sections }),
        onFileSelect: (path) => changeRowOpen(path, false),
        onFileOpen: (path) => changeRowOpen(path, true),
        ...(fileReveal === undefined ? {} : { onFileReveal: fileReveal.path }),
        ...(openGroup === undefined
            ? {}
            : {
                  onFileDownload: (path: string) => {
                      const target =
                          workspace.fileScope === "changed"
                              ? changesCheckouts?.targets.get(path)
                              : undefined;
                      fileSave(
                          target === undefined || target.kind === "edits"
                              ? openGroup.id
                              : target.groupId,
                          target?.path ?? path,
                      );
                  },
              }),
        onFilePreprocess: (path) => {
            // Only a file of the open group is read ahead
            // here; another workspace's is read once the
            // reader is there.
            const target =
                workspace.fileScope === "changed" ? changesCheckouts?.targets.get(path) : undefined;
            if (target !== undefined && target.kind !== "open") return;
            if (openGroup && happyAgentOnline())
                props.workspace.filePreprocess(
                    target?.groupId ?? openGroup.id,
                    target?.path ?? path,
                    fileTabKind(target?.path ?? path),
                );
        },
        onLayoutChange: (layout) => {
            if (openGroup) props.workspace.fileLayoutUpdate(openGroup.id, layout);
        },
        onScopeChange: (scope) => {
            if (
                openGroup &&
                (scope === "changed" ||
                    workspace.workspaceFiles !== undefined ||
                    happyAgentOnline())
            )
                props.workspace.fileScopeUpdate(openGroup.id, scope);
        },
        onToggle: (path, expanded) => props.workspace.fileTreeExpandedUpdate(path, expanded),
        onDirectoryPrefetch: (path) => props.workspace.fileTreeDirectoryPrefetch(path),
        onLoadMore: (path) => props.workspace.fileTreeLoadMore(path),
        ...(terminalHappyAgentAvailability === undefined
            ? {}
            : {
                  happyAgentAvailability: terminalHappyAgentAvailability,
                  happyAgentAvailabilityReason: availability.message,
              }),
        onReviewOpen: () => {
            if (openGroup) props.workspace.reviewOpen(openGroup.id);
        },
        scope: workspace.fileScope,
        search: workspace.fileSearch,
        // The field is controlled by the query the workspace holds, whose
        // snapshot otherwise reaches React a frame later: React would put the
        // field back to the last frame's query after each key, losing what was
        // typed in between.
        onSearchQueryChange: (query: string) =>
            reactFrameInputUpdate(props.workspace, () => props.workspace.fileSearchUpdate(query)),
        // The file in front: a cloud task's beside main, or this viewer's own.
        // In a task, the file it was last asked to reveal while none is.
        ...(taskSideFront?.kind === "file" && taskSideFront.agentId === taskOwnAgentId
            ? { selectedPath: taskSideFront.path }
            : taskPanes !== undefined && panel.filesRevealPath !== undefined
              ? { selectedPath: panel.filesRevealPath }
              : activeFile
                ? { selectedPath: activeFile.path }
                : {}),
        workspaceFiles: workspace.workspaceFiles,
        workspaceFilesLoading: workspace.workspaceFilesLoading,
    };

    // The task's shared tabs as each pane draws them: in its strip, ahead of
    // this viewer's own views, and as the views behind that strip.
    const taskTabItem = (tab: HappyAgentTaskLayoutTab): TabItem => {
        const id = taskTabStripId(tab.id);
        // The task's own chat is the task, as its pinned tab always was: it
        // moves but does not close. Any other tab closes, the last one
        // leaving the plain chat.
        const closable = !(tab.kind === "chat" && tab.agentId === taskOwnAgentId);
        switch (tab.kind) {
            case "chat": {
                if (tab.agentId === taskOwnAgentId && openGroup) {
                    const own = sessionTabs(
                        openGroup,
                        props.titleShimmerEnabled,
                        true,
                        openTask?.draft === true ? openTask.conversation.id : undefined,
                    )[0];
                    if (own) return { ...own, id, closable };
                }
                const subtask = taskSubtaskOf(tab.agentId);
                return {
                    id,
                    closable,
                    icon: "chat",
                    label: subtask?.conversation.title ?? t().app.palette.chat,
                    labelShimmer: props.titleShimmerEnabled,
                };
            }
            case "artifact":
                return {
                    id,
                    closable,
                    icon: "package",
                    label: artifactTabLabelOf(artifactTitles, artifactTitlesStore, tab.artifactId),
                };
            case "browser":
                return { id, closable, icon: "globe", label: taskBrowserLabel(tab.url) };
            case "files":
                return { id, closable, icon: "files", label: t().app.view.files };
            case "file":
                return {
                    id,
                    closable,
                    icon: fileTabIcon(tab.path, "file"),
                    label: tab.path.split("/").at(-1) ?? tab.path,
                };
            case "preview": {
                const listed = previewItems.find((preview) => preview.id === tab.previewId);
                const read = listed ? undefined : props.previews?.preview(tab.previewId).get();
                const preview = listed ?? (read?.type === "ready" ? read.value : undefined);
                return {
                    id,
                    closable,
                    icon: preview?.kind === "screen" ? "laptop" : "globe",
                    label: preview?.title ?? t().app.preview.title,
                };
            }
        }
    };
    const taskArtifactLive = props.browserContent
        ? artifactLiveRendererCreate(props.browserContent, props.browserConnectionId)
        : undefined;
    /**
     * What a tab naming an agent the task no longer has says in its place:
     * one archived, or never one of its agents. It can be closed from there.
     */
    const taskTabMissing = (tab: HappyAgentTaskLayoutTab): ReactNode => (
        <EmptyState
            action={{ label: t().app.tabs.close, onClick: () => taskTabClose(tab.id) }}
            description={t().app.view.tabAgentGone}
            icon={
                tab.kind === "chat"
                    ? "chat"
                    : tab.kind === "files"
                      ? "files"
                      : tab.kind === "preview"
                        ? "globe"
                        : "doc"
            }
            size="panel"
            title={
                tab.kind === "chat" ? t().app.view.chatUnavailable : t().app.view.filesUnavailable
            }
        />
    );
    /**
     * A tab's view in its pane, under the header its pane gives it: a view
     * with controls of its own draws the header itself, any other is laid in
     * the header's frame. The frame is there with the header and without it,
     * so a second tab arriving never mounts the view anew.
     */
    const taskTabContent = (tab: HappyAgentTaskLayoutTab, chrome: PaneHeaderChrome): ReactNode => {
        const framed = (content: ReactNode) => (
            <PaneHeader
                chrome={chrome}
                label={taskTabItem(tab).label}
                title={taskTabItem(tab).label}
            >
                {content}
            </PaneHeader>
        );
        switch (tab.kind) {
            case "chat":
                return tab.agentId === taskOwnAgentId
                    ? mainConversationBody
                    : taskSubtaskOf(tab.agentId) === undefined
                      ? framed(taskTabMissing(tab))
                      : framed(
                            <HappyAgentTaskChatView
                                agentId={tab.agentId}
                                artifactOpen={(artifactId, version) =>
                                    taskArtifactBeside?.(artifactId, version)
                                }
                                externalOpen={props.onExternalLinkOpen}
                                workspace={props.workspace}
                            />,
                        );
            case "artifact":
                return props.artifacts ? (
                    <HappyAgentTaskArtifactView
                        artifactId={tab.artifactId}
                        artifacts={props.artifacts}
                        {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                        {...(taskArtifactLive ? { artifactLive: taskArtifactLive } : {})}
                        entities={documentEntities}
                        onFileLinkOpen={documentFileLinkOpen}
                        pane={chrome}
                        onVersionChange={(version) =>
                            taskTabOpen({
                                kind: "artifact",
                                artifactId: tab.artifactId,
                                version: version ?? null,
                            })
                        }
                        places={artifactPlaces}
                        version={tab.version}
                        viewerId={taskTabStripId(tab.id)}
                    />
                ) : (
                    <EmptyState
                        description={t().app.view.artifactsUnsupported}
                        icon="package"
                        size="panel"
                        title={t().app.view.noArtifacts}
                    />
                );
            case "browser":
                return (
                    <HappyAgentTaskBrowserView
                        agentId={tab.agentId}
                        // Only the open conversation's computer is known here:
                        // another agent's page, such as a subtask's, is not
                        // labelled with it.
                        {...(browserComputer === undefined ||
                        conversation.type !== "ready" ||
                        conversation.value.conversationId !== tab.agentId
                            ? {}
                            : { context: browserComputer })}
                        onExternalOpen={props.onExternalLinkOpen}
                        browserConnectionId={props.browserConnectionId}
                        {...(props.browserContent ? { browserContent: props.browserContent } : {})}
                        {...(availability.online
                            ? {}
                            : {
                                  unavailable: availability.message ?? t().app.view.browserPaused,
                              })}
                        url={tab.url}
                        workspaceId={
                            taskSubtaskOf(tab.agentId)?.workspaceId ??
                            layoutTask?.workspaceId ??
                            (props.groupId as HappyAgentGroupId)
                        }
                    />
                );
            case "files": {
                if (tab.agentId === taskOwnAgentId)
                    return <HappyAgentFilesView {...filesView} pane={chrome} />;
                const subtask = taskSubtaskOf(tab.agentId);
                if (subtask === undefined) return framed(taskTabMissing(tab));
                // Only the open chat's folder is listed here; another agent's
                // is listed in its own chat.
                return framed(
                    <EmptyState
                        action={{
                            label: t().app.view.openItsChat,
                            onClick: () => props.onChatSelect(subtask.workspaceId, tab.agentId),
                        }}
                        description={t().app.view.filesInOwnChat({
                            name: subtask.conversation.title,
                        })}
                        icon="files"
                        secondaryAction={{
                            label: t().app.tabs.close,
                            onClick: () => taskTabClose(tab.id),
                        }}
                        size="panel"
                        title={t().app.view.filesOfAnotherAgent}
                    />,
                );
            }
            case "file": {
                const groupId =
                    tab.agentId === taskOwnAgentId || taskSubtaskOf(tab.agentId) !== undefined
                        ? taskAgentFolder(tab.agentId)
                        : undefined;
                if (groupId === undefined) return framed(taskTabMissing(tab));
                // Where Git keeps no change for a file of the task's own
                // folder, its changes are what the conversation's edits did.
                const edits =
                    tab.view === "diff" &&
                    tab.agentId === taskOwnAgentId &&
                    conversation.type === "ready" &&
                    changesCheckouts?.targets.get(tab.path)?.kind !== "open" &&
                    !(openGroup?.changes.some((change) => change.path === tab.path) ?? false)
                        ? conversationEditsFileDiff(
                              conversation.value.fileEdits,
                              conversationCwd === undefined
                                  ? tab.path
                                  : `${conversationCwd.replace(/\/+$/u, "")}/${tab.path}`,
                              conversationCwd,
                          )
                        : undefined;
                if (edits) return framed(<FileChangeDiff file={edits} />);
                return (
                    <HappyAgentTaskFileView
                        body={(file) => mainFileBody(file, () => taskTabClose(tab.id), chrome)}
                        files={workspace.fileTabs}
                        groupId={groupId}
                        path={tab.path}
                        pane={chrome}
                        view={tab.view}
                        workspace={props.workspace}
                    />
                );
            }
            case "preview":
                return props.previews ? (
                    <ComputerPreviewTabView
                        {...(props.browserContent ? { browserContent: props.browserContent } : {})}
                        browserConnectionId={props.browserConnectionId}
                        chrome={chrome}
                        onClose={() => taskTabClose(tab.id)}
                        previewId={tab.previewId}
                        previews={props.previews}
                    />
                ) : (
                    framed(
                        <EmptyState
                            action={{
                                label: t().app.tabs.close,
                                onClick: () => taskTabClose(tab.id),
                            }}
                            description={t().app.view.previewsUnsupported}
                            icon="globe"
                            size="panel"
                            title={t().app.view.noPreviews}
                        />,
                    )
                );
        }
    };
    /**
     * The side pane's shared tabs as kept views: the one in front drawn, the
     * rest kept as they were last drawn.
     */
    const taskSideViews = (layout: PaneHeaderChrome["layout"]): RetainedView[] =>
        (taskPanes?.side?.tabs ?? []).map((tab) =>
            tab.id === taskSideFront?.id
                ? {
                      id: taskTabStripId(tab.id),
                      content: taskTabContent(tab, taskPaneHeaderChrome(tab, layout)),
                  }
                : { id: taskTabStripId(tab.id) },
        );
    // Whether main draws the conversation, which is also when the reader
    // counts as looking at the session. A task's main is its own chat.
    const mainConversationShown = mainConversationDisplayed;
    const taskSideShared: HappyAgentPanelShared | undefined =
        taskPanes === undefined
            ? undefined
            : {
                  tabs: taskPanes.side?.tabs.map(taskTabItem) ?? [],
                  ...(taskSide?.front === "start" && taskSide.startOpen
                      ? { own: "start" as const }
                      : !taskSideLocal && taskSideFront === undefined
                        ? { own: "activity" as const }
                        : {}),
                  startOpen: taskSide?.startOpen === true,
                  onStart: () => props.workspace.panel.taskSideStartShow(),
                  onStartClose: () => props.workspace.panel.taskSideStartClose(),
                  ...(taskSideFront ? { front: taskTabStripId(taskSideFront.id) } : {}),
                  views: taskSideViews,
                  onSelect: (stripId) => {
                      const tabId = taskTabIdOf(stripId);
                      if (tabId !== undefined) taskTabSelect(tabId);
                  },
                  onClose: (stripId) => {
                      const tabId = taskTabIdOf(stripId);
                      if (tabId !== undefined) taskTabClose(tabId);
                  },
                  onReorder: (after, movedId) => {
                      // A view of this viewer's own has no place in the shared
                      // order, so dragging one writes nothing.
                      const tabId = taskTabIdOf(movedId);
                      if (tabId !== undefined)
                          taskTabMove(tabId, taskTabReorderIndex(after, movedId));
                  },
                  menuItems: (stripId) => {
                      const tabId = taskTabIdOf(stripId);
                      return tabId === undefined ? [] : taskTabMenuItems(tabId);
                  },
                  onMenuSelect: (stripId, itemId) => {
                      const tabId = taskTabIdOf(stripId);
                      if (tabId !== undefined) taskTabMenuSelect(tabId, itemId);
                  },
                  frontChat: taskSideFront?.kind === "chat",
                  frontOwnChat:
                      taskSideFront?.kind === "chat" && taskSideFront.agentId === taskOwnAgentId,
                  ...(taskSideFront === undefined
                      ? {}
                      : { bandMenu: taskPaneBandMenu(taskSideFront) }),
                  addTools: (() => {
                      const add = (opened: HappyAgentTaskLayoutTabOpen) => {
                          taskStartReplace();
                          taskTabOpen(opened);
                      };
                      const artifacts = props.artifacts;
                      const owner = taskOwnAgentId;
                      return [
                          ...(artifacts && owner !== undefined
                              ? [
                                    {
                                        id: "document",
                                        icon: "doc",
                                        label: t().app.attachments.document,
                                        // Opened once the Happy Agent has it, so the
                                        // viewer never reads a document that is not
                                        // there yet; a refusal is said on this tab.
                                        onSelect: () => {
                                            const made = artifacts.creation().documentCreate(owner);
                                            made?.created.then(
                                                () =>
                                                    add({
                                                        kind: "artifact",
                                                        artifactId: made.artifactId,
                                                        version: null,
                                                    }),
                                                () => undefined,
                                            );
                                        },
                                    } satisfies BrowserStartTool,
                                ]
                              : []),
                          ...(owner === undefined
                              ? []
                              : [
                                    {
                                        id: "files",
                                        icon: "files",
                                        label: t().app.view.files,
                                        onSelect: () => add({ kind: "files", agentId: owner }),
                                    } satisfies BrowserStartTool,
                                ]),
                      ];
                  })(),
                  ...(browserComputer === undefined ? {} : { browserContext: browserComputer }),
                  addPage: (url) => {
                      if (taskOwnAgentId === undefined) return;
                      taskStartReplace();
                      taskTabOpen({ kind: "browser", agentId: taskOwnAgentId, url });
                  },
              };

    // A link followed in a shared document opens the way the same link in
    // this conversation's messages does: a file of the task's tree as a shared
    // tab, a Happy entity where the chat opens it, and any other link through
    // the window's own link handling.
    const editorHostShared = use(ArtifactEditorContext);
    const editorHost: ArtifactEditorHost | undefined = editorHostShared && {
        ...editorHostShared,
        linkOpen: (url) => {
            const file = messageFileLinkFromHref(url, documentEntities);
            const reference =
                file === undefined ? messageReferenceFromHref(url, documentEntities) : undefined;
            if (file !== undefined) documentFileLinkOpen(file);
            else if (reference !== undefined) documentEntities.open(reference);
            else editorHostShared.linkOpen(url);
        },
    };
    // Inside the peek, a link a document carries to something the peek can
    // show replaces what it shows, in place; anything else opens as it does
    // in a pane.
    const peekEditorHost: ArtifactEditorHost | undefined = editorHost && {
        ...editorHost,
        linkOpen: (url) => {
            const file = messageFileLinkFromHref(url, documentEntities);
            const reference =
                file === undefined ? messageReferenceFromHref(url, documentEntities) : undefined;
            const target =
                file !== undefined
                    ? peekTargetOf({ kind: "fileLink", link: file })
                    : reference !== undefined
                      ? peekTargetOf({ kind: "reference", reference })
                      : undefined;
            if (target !== undefined) placeStore.peekOpen(target);
            else editorHost.linkOpen(url);
        },
    };
    /*
     * The peek: a quick look, over main, at what a transcript shows, opened
     * by a plain click on it. It is this viewer's alone and writes nothing:
     * the window's stack holds its places, and it reads its thing with the
     * same views a pane would. Make it main and Split keep the thing, with
     * what opening it for real does in this workspace.
     */
    const peekEntities = messageReferenceEntities(workspace.list);
    /** The folder a file of a group lives in belongs to which of the task's agents. */
    const peekFileAgent = (groupId: HappyAgentGroupId): HappyAgentSessionId | undefined =>
        layoutTask !== undefined && groupId === layoutTask.workspaceId
            ? taskOwnAgentId
            : (taskSubtasks.find((subtask) => subtask.workspaceId === groupId)?.conversation.id as
                  | HappyAgentSessionId
                  | undefined);
    /** What a transcript's link names, as a peek shows it; nothing for what does not peek. */
    const peekTargetOf = (link: PeekLink): HappyAgentPeekTarget | undefined => {
        if (link.kind === "reference") {
            const reference = link.reference;
            if (reference.kind === "artifact")
                return props.artifacts === undefined
                    ? undefined
                    : peekArtifact(reference.id as HappyAgentArtifactId, reference.version);
            if (reference.kind !== "agent") return undefined;
            const agentId = reference.id as HappyAgentSessionId;
            // An agent no listing holds, such as an archived subtask, is where
            // its read by id puts it; a delegated child nothing names is a chat
            // of the open group, as the card that names it opens it today.
            const read = agentTitles.get(agentId);
            const groupId =
                (peekEntities.agents.get(agentId)?.groupId as HappyAgentGroupId | undefined) ??
                taskSubtasks.find((subtask) => subtask.conversation.id === agentId)?.workspaceId ??
                (read?.type === "ready" ? (read.workspaceId as HappyAgentGroupId) : undefined) ??
                openGroup?.id;
            return groupId === undefined ? undefined : { kind: "chat", groupId, agentId };
        }
        const selection = (range: HappyAgentFileLineRange | undefined) =>
            range === undefined ? {} : { selection: range };
        if (link.kind === "fileLink") {
            const target = link.link.target;
            const groupId =
                taskLinkGroup(link.link) ??
                (target.type === "workspace"
                    ? (target.workspaceId as HappyAgentGroupId)
                    : (peekEntities.agents.get(target.agentId)?.groupId as
                          | HappyAgentGroupId
                          | undefined));
            return groupId === undefined
                ? undefined
                : {
                      kind: "file",
                      groupId,
                      path: link.link.path,
                      view: fileTabKind(link.link.path),
                      ...selection(link.link.selection),
                  };
        }
        if (openGroup?.create === undefined) return undefined;
        const path = workspacePathRelative(link.path, openGroup.create.cwd);
        return {
            kind: "file",
            groupId: openGroup.id,
            path,
            view: fileTabKind(path),
            ...selection(link.selection),
        };
    };
    /**
     * Whether this workspace has a side pane for the thing. A chat never goes
     * there: every chat opens in the main view, wherever it is opened from
     * (Kirill: "for now all chats in the main view only").
     */
    const peekSplitOffered = (target: HappyAgentPeekTarget): boolean => target.kind !== "chat";
    /** Whether a shared tab shows the thing. */
    const peekTabShows = (
        tab: HappyAgentTaskLayoutTab | undefined,
        target: HappyAgentPeekTarget,
    ): boolean => {
        if (tab === undefined) return false;
        if (target.kind === "artifact")
            return (
                tab.kind === "artifact" &&
                tab.artifactId === target.artifactId &&
                tab.version === (target.version ?? null)
            );
        if (target.kind === "chat") return tab.kind === "chat" && tab.agentId === target.agentId;
        return (
            tab.kind === "file" &&
            tab.path === target.path &&
            tab.agentId === peekFileAgent(target.groupId)
        );
    };
    /** What the thing is called, for the sheet's name and a chat's tab. */
    const peekLabel = (target: HappyAgentPeekTarget): string => {
        if (target.kind === "file") return target.path.split("/").at(-1) ?? target.path;
        if (target.kind === "chat")
            return (
                peekEntities.agents.get(target.agentId)?.label ??
                taskSubtasks.find((subtask) => subtask.conversation.id === target.agentId)
                    ?.conversation.title ??
                t().app.palette.chat
            );
        // Its title even once deleted; one not read yet is asked for by name.
        const held = artifactTitles.get(target.artifactId);
        if (held?.type === "ready") return held.title.trim() || t().app.references.untitledArtifact;
        return artifactTabLabelOf(artifactTitles, artifactTitlesStore, target.artifactId);
    };
    /** Puts the thing in a side pane tab, with the side pane's own rules. */
    const peekSplit = (target: HappyAgentPeekTarget) => {
        if (placeStore.get().peek) placeStore.peekKeep("side");
        else placeStore.focusUpdate("side");
        if (target.kind === "artifact") {
            if (taskArtifactBeside) taskArtifactBeside(target.artifactId, target.version);
            else if (props.artifacts)
                artifactBesideOpen({
                    artifacts: props.artifacts,
                    panel: props.workspace.panel,
                    artifactId: target.artifactId,
                    ...(target.version === undefined ? {} : { version: target.version }),
                });
            return;
        }
        // A chat opens in the main view, never in a side pane.
        if (target.kind === "chat") {
            peekMain(target);
            return;
        }
        if (taskFileShow(target.groupId, target.path, target.view, target.selection)) return;
        if (target.groupId === openGroup?.id)
            props.workspace.fileReferenceOpen(
                target.groupId,
                target.path,
                target.view,
                target.selection,
            );
        else
            props.workspace.fileLinkOpen(
                {
                    target: { type: "workspace", workspaceId: target.groupId },
                    path: target.path,
                    ...(target.selection === undefined ? {} : { selection: target.selection }),
                },
                target.view,
            );
    };
    /**
     * Keeps the thing as main: a chat is gone to; a task's main is its own
     * chat, so there the thing opens in the side pane; elsewhere it opens as
     * opening it for real does there.
     */
    const peekMain = (target: HappyAgentPeekTarget) => {
        if (taskPanes !== undefined && target.kind !== "chat") {
            peekSplit(target);
            return;
        }
        placeStore.peekKeep("main");
        if (target.kind === "chat") {
            props.onChatSelect(target.groupId, target.agentId);
            return;
        }
        if (target.kind === "artifact") {
            // This device's panel keeps what it was showing, open or folded.
            props.workspace.artifactMainOpen(target.artifactId, target.version);
            return;
        }
        if (target.groupId !== openGroup?.id) {
            peekSplit(target);
            return;
        }
        props.workspace.fileOpen(target.groupId, target.path, target.view);
        props.onFileSelect(target.groupId, props.chatId, target.path, target.view);
    };
    const peekLinks: PeekLinks = {
        offer: (link) => {
            const target = peekTargetOf(link);
            if (target === undefined) return undefined;
            const split = peekSplitOffered(target);
            // A task's main is its own chat: what the side pane takes never opens there.
            return { split, main: taskPanes === undefined || !split };
        },
        open: (link, how) => {
            const target = peekTargetOf(link);
            if (target === undefined) return;
            if (how === "split") peekSplit(target);
            else if (how === "main") peekMain(target);
            // Something already in front of a pane is not peeked at: focus goes there.
            else if (
                placeStore.get().peek === undefined &&
                target.kind === "chat" &&
                taskPanes !== undefined &&
                target.agentId === taskOwnAgentId
            )
                placeStore.focusUpdate("main");
            else if (
                placeStore.get().peek === undefined &&
                target.kind !== "chat" &&
                taskSideShown &&
                peekTabShows(taskSideFront, target)
            )
                placeStore.focusUpdate("side");
            // With the peek off, a plain click opens the thing for real: in the
            // side pane where it can go there, as main otherwise.
            else if (!PEEK_ENABLED) {
                if (peekSplitOffered(target)) peekSplit(target);
                else peekMain(target);
            } else placeStore.peekOpen(target);
        },
    };
    // A peek names what it shows in one row, as a pane with one tab does; it
    // has no rows of a pane's own, and closing is the sheet's.
    const peekChrome: PaneHeaderChrome = { layout: "lone" };
    /** What the peek shows, with the view a pane would show it with. */
    const peekContent = (target: HappyAgentPeekTarget): ReactNode => {
        if (target.kind === "chat")
            return (
                <HappyAgentTaskChatView
                    agentId={target.agentId}
                    artifactOpen={(artifactId, version) =>
                        placeStore.peekOpen(peekArtifact(artifactId, version))
                    }
                    externalOpen={props.onExternalLinkOpen}
                    workspace={props.workspace}
                />
            );
        if (target.kind === "file")
            return (
                <HappyAgentTaskFileView
                    // A peek is for reading: nothing typed here could be lost
                    // to closing it, and a file another checkout lends stays
                    // as unwritable as its linked preview.
                    body={(file) => mainFileBody(file, undefined, peekChrome, peekReadOnly())}
                    files={workspace.fileTabs}
                    groupId={target.groupId}
                    path={target.path}
                    pane={peekChrome}
                    view={target.view}
                    workspace={props.workspace}
                />
            );
        return props.artifacts ? (
            <HappyAgentTaskArtifactView
                artifactId={target.artifactId}
                artifacts={props.artifacts}
                {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                {...(taskArtifactLive ? { artifactLive: taskArtifactLive } : {})}
                entities={peekDocumentEntities}
                onFileLinkOpen={peekFileLinkOpen}
                pane={peekChrome}
                onVersionChange={(version) =>
                    placeStore.peekOpen(peekArtifact(target.artifactId, version))
                }
                places={artifactPlaces}
                version={target.version ?? null}
                viewerId={`peek:${openGroup?.id ?? ""}`}
            />
        ) : null;
    };
    /** An artifact or agent a document in the peek names shows in the peek's place. */
    const peekDocumentEntities: MessageReferences = {
        ...documentEntities,
        open: (reference) => {
            const target = peekTargetOf({ kind: "reference", reference });
            if (target === undefined) documentEntities.open(reference);
            else placeStore.peekOpen(target);
        },
    };
    /** A file link inside the peek shows its file in the peek's place. */
    const peekFileLinkOpen = (link: HappyAgentFileLink) => {
        const target = peekTargetOf({ kind: "fileLink", link });
        if (target === undefined) documentFileLinkOpen(link);
        else placeStore.peekOpen(target);
    };
    // The header's activity status shows the side pane on its Activity tab,
    // unfolding the layout's pane where it is folded.
    const taskActivityShow = () => {
        if (taskPanes?.side !== undefined)
            taskLayoutChange((stored, own) =>
                happyAgentTaskLayoutSideCollapsedSet(stored, own, false),
            );
        props.workspace.activityPanelOpen();
    };
    // Who else is looking at the chat main shows, and the link to it.
    const taskShareNoun = taskOwnAgentId === undefined ? undefined : tabAgentNoun(taskOwnAgentId);
    const taskShareLink =
        taskOwnAgentId === undefined || taskShareNoun === undefined
            ? undefined
            : agentLink(props, taskOwnAgentId, taskShareNoun);
    // A task with nothing said in it yet has nothing to share: its link
    // comes with its first message.
    const taskChatEmpty = conversation.type === "ready" && conversation.value.entries.length === 0;
    // An archived task says so over its chat, beside who else is here: on its
    // way back, still being archived, or archived for good.
    const archiveStatus = workspace.archiveStatus;
    const taskPinsStore = chatPinsStore;
    const taskReceiptsStore =
        props.chatId === undefined
            ? undefined
            : props.workspace.receipts(props.chatId as HappyAgentSessionId);
    const taskHeaderPeople = (
        <>
            {previewStore !== undefined && taskPanes !== undefined ? (
                <ComputerPreviewHeaderButtonSurface onOpen={previewOpen} store={previewStore} />
            ) : null}
            {activityStore !== undefined ? (
                <HappyAgentActivityHeaderStatusSurface
                    onOpen={taskActivityShow}
                    store={activityStore}
                />
            ) : null}
            {archiveStatus !== undefined ? (
                <Badge
                    label={archiveStatusLabel(archiveStatus)}
                    variant={archiveStatus === "archived" ? "neutral" : "warning"}
                />
            ) : null}
            {taskReceiptsStore !== undefined && mainConversationShown ? (
                <ReceiptsSlot store={taskReceiptsStore} />
            ) : null}
            {props.chatId !== undefined && mainConversationShown ? (
                <HappyAgentViewersSlot
                    compact
                    target={{ type: "agent", id: props.chatId }}
                    viewers={props.viewers}
                />
            ) : null}
            {taskPinsStore !== undefined && props.chatId !== undefined && mainConversationShown ? (
                <PinnedMessagesSlot
                    agentName={() => "Happy"}
                    editable
                    onOpen={(messageId) =>
                        void props.workspace
                            .messageReveal(props.chatId as HappyAgentSessionId, messageId)
                            .catch(() => undefined)
                    }
                    {...(props.artifacts ? { people: props.artifacts.people() } : {})}
                    store={taskPinsStore}
                />
            ) : null}
            {taskShareLink !== undefined && !taskChatEmpty ? (
                <CopyButton
                    glyph={(copied) => <Icon name={copied ? "check" : "link"} size={14} />}
                    label={t().app.menu.copyLinkTo({ noun: taskShareNoun ?? "task" })}
                    text={taskShareLink}
                />
            ) : null}
            {openTaskAudience}
            {openTaskPrivateBar}
        </>
    );
    const peek = place.peek;
    const peekSheet =
        peek === undefined ? undefined : (
            <PeekSheet
                label={peekLabel(peek.target)}
                onClose={() => placeStore.peekClose()}
                onMain={() => peekMain(peek.target)}
                {...(peekSplitOffered(peek.target)
                    ? { onSplit: () => peekSplit(peek.target) }
                    : {})}
            >
                <HappyAgentWorkspaceContexts
                    editorHost={peekEditorHost}
                    fileDownload={fileSaveHost}
                    fileReveal={fileReveal}
                    peekLinks={peekLinks}
                >
                    {peekContent(peek.target)}
                </HappyAgentWorkspaceContexts>
            </PeekSheet>
        );

    return (
        <HappyAgentWorkspaceContexts
            editorHost={editorHost}
            fileDownload={fileSaveHost}
            fileReveal={fileReveal}
            peekLinks={peekLinks}
        >
            <TaskLayout
                peek={peekSheet}
                // Another task or subtask is another workspace: nothing glides
                // between two of them. The side pane's own state follows the
                // switch through the panel store, so a size it brings a render
                // after the switch is still the switch, not a change inside
                // the workspace: its owner is part of the scope.
                motionScope={`${taskOwnAgentId ?? openGroup?.id ?? ""}:${panel.taskSide?.owner ?? ""}`}
                // A chat narrower than this yields to the pane. The activity card
                // overlays the chat and never changes the width it needs.
                mainReadableWidth={420}
                // A task's chat runs under the band, so its header controls
                // stand in pills: who else is here and its link over the
                // chat's column, the side pane's toggle in main's corner.
                {...(taskPanes !== undefined
                    ? {
                          controlsAppearance: TASK_HEADER_PILL,
                          mainControls: {
                              label: t().app.view.peopleAndSharing,
                              content: taskHeaderPeople,
                          },
                      }
                    : {})}
                {...(checkoutClosed
                    ? {}
                    : {
                          onSideCollapsedChange: (collapsed: boolean) => {
                              if (taskPanes === undefined) props.workspace.panel.panelToggle();
                              else taskSideToggle(collapsed);
                              sideFocusRepair();
                          },
                          sideToggleShortcut: APP_SHORTCUTS.panelToggle,
                      })}
                // A task's side pane is sized by the reader's layout. Otherwise
                // the size this checkout was last left at, or a third where
                // nobody has sized it; opening a file beside the chat stores
                // half the room, so it never shrinks back when another tab
                // comes to the front. Passed on every render rather than
                // seeded once, so moving to another project shows that
                // project's size instead of carrying this one's across.
                size={
                    taskSide?.size ??
                    taskPanes?.size ??
                    workspace.panelSize ??
                    HAPPY_AGENT_TASK_LAYOUT_DEFAULT_SIZE
                }
                onSizeChange={(size) => {
                    // A snap is a ratio, anywhere else the side's held width,
                    // which the layout keeps within its bounds.
                    if (taskPanes?.size !== undefined)
                        taskLayoutChange((stored, own) =>
                            happyAgentTaskLayoutSizeSet(stored, own, size),
                        );
                    else if (taskPanes !== undefined)
                        props.workspace.panel.taskSideSizeUpdate(size);
                    else if (openGroup) props.workspace.panelSizeUpdate(openGroup.id, size);
                }}
                focus={place.focus}
                onFocusChange={(pane) => placeStore.focusUpdate(pane)}
                // Folded away, the panel stays mounted out of sight, so what it
                // keeps — its tabs' views, where they were scrolled — is there
                // when it opens again. Leaving the workspace lets those go.
                sideCollapsed={taskPanes === undefined ? !panel.open : !taskSideShown}
                side={
                    // The panel reads and writes the checkout: a file tree, a diff,
                    // a terminal. None of them has anything to open until the
                    // checkout is there, so while it is being prepared the panel is
                    // not drawn at all rather than drawn empty. It comes back on its
                    // own — the reader's choice to have it open is untouched here.
                    !checkoutClosed ? (
                        <HappyAgentPanelBody
                            workspace={props.workspace}
                            {...(props.onBrowserSettingsOpen
                                ? { onBrowserSettingsOpen: props.onBrowserSettingsOpen }
                                : {})}
                            {...(props.settingsDialogs
                                ? { settingsDialogs: props.settingsDialogs }
                                : {})}
                            {...(taskSideShared ? { shared: taskSideShared } : {})}
                            {...(startRefused ? { startRefused } : {})}
                            {...filesView}
                            {...(openGroup ? { groupId: openGroup.id } : {})}
                            externalOpen={props.onExternalLinkOpen}
                            {...(panelCloseTarget ? { closeShortcut: APP_SHORTCUTS.tabClose } : {})}
                            {...(props.artifacts && props.onArtifactOpen
                                ? {
                                      artifacts: {
                                          artifacts: props.artifacts,
                                          context: happyAgentArtifactChatContext(
                                              artifactPlaces,
                                              props.groupId,
                                              props.chatId,
                                          ),
                                          onOpen: props.onArtifactOpen,
                                          places: artifactPlaces,
                                          ...(props.artifactPage
                                              ? { page: props.artifactPage }
                                              : {}),
                                          entities: documentEntities,
                                          onFileLinkOpen: documentFileLinkOpen,
                                      },
                                  }
                                : {})}
                            {...(props.artifacts && props.chatId
                                ? {
                                      // The same untitled document a task's new tab
                                      // makes, opened once the Happy Agent has it.
                                      onDocumentNew: (replacing: HappyAgentPanelTabId) => {
                                          const panelStore = props.workspace.panel;
                                          const made = props
                                              .artifacts!.creation()
                                              .documentCreate(props.chatId as HappyAgentSessionId);
                                          // The new tab goes first: closing it after would
                                          // hand the panel's front to its neighbour.
                                          made?.created.then(
                                              () => {
                                                  panelStore.tabClose(replacing);
                                                  panelStore.artifactViewOpen(made.artifactId);
                                              },
                                              () => undefined,
                                          );
                                      },
                                  }
                                : {})}
                            activity={
                                conversation.type === "ready" ? conversation.value : undefined
                            }
                            {...(conversation.type === "ready"
                                ? {
                                      repositories: activityRepositoriesOf(
                                          checkouts,
                                          conversation.value,
                                      ),
                                  }
                                : {})}
                            {...(workList ? { work: workList } : {})}
                            {...(activityStore || previewsLead
                                ? { activityGroups: activityGroupsOf(activityStore) }
                                : {})}
                            canStartBrowser={
                                availability.online &&
                                openGroup !== undefined &&
                                props.chatId !== undefined
                            }
                            {...(deviceBridgeSupport && deviceBridges && openGroup
                                ? {
                                      devices: {
                                          groupId: openGroup.id,
                                          support: deviceBridgeSupport,
                                          bridges: deviceBridges,
                                      },
                                  }
                                : {})}
                            browserContent={props.browserContent}
                            browserConnectionId={props.browserConnectionId}
                            htmlPreview={props.htmlPreview}
                            mediaWindow={props.mediaWindow}
                            {...(workspace.panelFile && fileReveal !== undefined
                                ? {
                                      onPanelFileReveal: () => {
                                          const file = workspace.panelFile;
                                          if (file) fileTabReveal(file)?.path(file.path);
                                      },
                                  }
                                : {})}
                            now={now}
                            {...(availability.online
                                ? {
                                      onActivityProcessStop: (processId: number) => {
                                          void props.workspace
                                              .backgroundProcessStop(processId)
                                              .catch(() => undefined);
                                      },
                                  }
                                : {})}
                            onActivityOpen={() => props.workspace.activityPanelOpen()}
                            onUsageOpen={() => props.workspace.usagePanelOpen()}
                            {...(openGroup
                                ? {
                                      // Going to a child leaves the side pane as
                                      // it is, so Back finds it on its tab.
                                      onSubagentSelect: (sessionId: string) => {
                                          props.onChatSelect(
                                              openGroup.id,
                                              sessionId as HappyAgentSessionId,
                                          );
                                      },
                                  }
                                : {})}
                            {...(workspace.panelFile ? { panelFile: workspace.panelFile } : {})}
                            fileBody={mainFileBody}
                            onPanelFileClose={() => props.workspace.filePanelClose()}
                            onViewClose={panelViewClose}
                            onViewTransfer={(viewId) => {
                                if (viewId === "artifact") {
                                    const view = panel.artifactView;
                                    if (!view || !props.artifacts || !openGroup) return;
                                    props.workspace.artifactPlacementUpdate(
                                        viewId,
                                        "main",
                                        artifactVersionOnScreen(
                                            props.artifacts.tabViewer(
                                                panelArtifactViewId(openGroup.id),
                                            ),
                                            view.artifactId,
                                            view.version,
                                        ),
                                    );
                                    return;
                                }
                                const file =
                                    viewId === HAPPY_AGENT_PANEL_FILE_VIEW_ID
                                        ? workspace.panelFile
                                        : workspace.fileTabs.find((tab) => tab.id === viewId);
                                props.workspace.viewPlacementUpdate(viewId, "main");
                                if (file)
                                    props.onFileSelect(
                                        file.groupId,
                                        props.chatId,
                                        file.path,
                                        file.kind,
                                    );
                            }}
                            panel={panel}
                            {...(changeDiff === undefined ? {} : { changeDiff })}
                            previewTool={previewTool}
                            {...(previewMedia
                                ? {
                                      previewMedia,
                                      toolMediaDocument: props.workspace.toolMediaDocument(),
                                  }
                                : {})}
                            store={props.workspace.panel}
                        />
                    ) : undefined
                }
                main={
                    openGroup ? (
                        <>
                            {/* No banner for an unreachable Happy Agent. The sidebar footer says
                        that once, and repeating it here
                        pushed the transcript down for something the reader was
                        already told — in the one surface where the shift is
                        most expensive. What this conversation still owes is the
                        local part: its composer and actions go read-only, which
                        they do on `availability` without any chrome of their
                        own. */}
                            <WindowShortcuts
                                actions={[
                                    // Cmd-W is consistently the workspace's close
                                    // command. The live handler simply has nothing to
                                    // do when Files or an offline session is the only
                                    // current target.
                                    { run: activeTabClose, shortcut: APP_SHORTCUTS.tabClose },
                                    ...(checkoutClosed
                                        ? []
                                        : [
                                              {
                                                  run: panelToggle,
                                                  shortcut: APP_SHORTCUTS.panelToggle,
                                              },
                                              {
                                                  run: panelToggle,
                                                  shortcut: APP_SHORTCUTS.panelToggleAlternate,
                                              },
                                          ]),
                                    ...(sessionCreateAvailable
                                        ? [
                                              {
                                                  run: () =>
                                                      groupConversationCreate(
                                                          openGroup,
                                                          "shortcut",
                                                      ),
                                                  shortcut: APP_SHORTCUTS.sessionCreate,
                                              },
                                          ]
                                        : []),
                                ]}
                            />
                            {workspace.conversationArchiveConfirm ? (
                                // Light on purpose: nothing behind it dims, a press
                                // anywhere else puts it away, and Enter says yes.
                                <ModalOverlay
                                    backdrop="clear"
                                    onDismiss={() =>
                                        props.workspace.conversationArchiveConfirmClose()
                                    }
                                >
                                    <ConfirmPopover
                                        confirmLabel={t().app.view.archive}
                                        initialFocus="confirm"
                                        onCancel={() =>
                                            props.workspace.conversationArchiveConfirmClose()
                                        }
                                        onConfirm={conversationArchiveConfirmAnswer}
                                        title={t().app.view.archiveConfirm}
                                        tone="warning"
                                    />
                                </ModalOverlay>
                            ) : null}
                            {/* Chats say workspace errors above their input. Keep the
                        lane mounted but empty there, preserving the tab strip
                        and transcript identities. Views without a composer use
                        it as their fallback. Preparation stays in the sidebar
                        while the chat is on screen. */}
                            <WorkspaceLifecycleLane
                                {...(openGroup.lifecycle?.phase === "failed" &&
                                openGroup.lifecycle.reason !== undefined
                                    ? { detail: openGroup.lifecycle.reason }
                                    : {})}
                                name={openGroup.name}
                                {...(openGroup.path ? { path: openGroup.path } : {})}
                                {...(openGroupPhase !== undefined &&
                                !openGroupNotice &&
                                !preparingChatOnScreen &&
                                !workspaceNoticeInComposer
                                    ? { phase: openGroupPhase }
                                    : {})}
                            />
                            {openGroupNotice ? (
                                // Nothing has run here and the place itself will never
                                // take one: a composer would collect a message for a
                                // checkout that is not coming. What happened to the
                                // workspace is the whole screen instead.
                                //
                                // A checkout Happy Agent is still preparing is deliberately not
                                // this case. Happy Agent has already said where it will be and
                                // holds a session's work until it is there, so an empty
                                // new workspace shows its composer immediately with the
                                // lane above saying what is happening to it.
                                <WorkspaceLifecycleNotice
                                    {...(openGroup.lifecycle?.phase === "failed" &&
                                    openGroup.lifecycle.reason !== undefined
                                        ? { detail: openGroup.lifecycle.reason }
                                        : {})}
                                    name={openGroup.name}
                                    {...(openGroup.path ? { path: openGroup.path } : {})}
                                    phase={openGroupPhase}
                                />
                            ) : (
                                <TabbedPane
                                    actions={
                                        /* A tab is a session, so adding one starts it
                                   directly in the addressed project or worktree.
                                   A checkout that cannot take one yet keeps the
                                   control disabled rather than dropping it; a
                                   bot or task can never take a second chat, so
                                   it offers none. */
                                        openGroup.singleConversationId === undefined &&
                                        !props.chatWindow ? (
                                            <Tooltip
                                                label={t().app.view.sessionCreateInProject}
                                                placement="bottom"
                                                shortcut={APP_SHORTCUTS.sessionCreate}
                                            >
                                                <Button
                                                    aria-label={t().app.view.sessionCreateInProject}
                                                    disabled={!sessionCreateAvailable}
                                                    icon="plus"
                                                    iconOnly
                                                    onClick={() =>
                                                        groupConversationCreate(openGroup)
                                                    }
                                                    size="small"
                                                    variant="ghost"
                                                />
                                            </Tooltip>
                                        ) : null
                                    }
                                    activeId={workspace.activeMainViewId ?? props.chatId ?? ""}
                                    // Who else is looking at the session, while the
                                    // session is what the main pane shows.
                                    // A task's stand in a pill over main's band instead.
                                    trailing={
                                        taskPanes === undefined &&
                                        props.chatId !== undefined &&
                                        mainConversationShown ? (
                                            <>
                                                {taskReceiptsStore !== undefined ? (
                                                    <ReceiptsSlot store={taskReceiptsStore} />
                                                ) : null}
                                                <HappyAgentViewersSlot
                                                    target={{
                                                        type: "agent",
                                                        id: props.chatId,
                                                    }}
                                                    viewers={props.viewers}
                                                />
                                            </>
                                        ) : undefined
                                    }
                                    // One document needs no strip: the band floats over the
                                    // content, and without a second tab it goes, giving
                                    // that document the full height without moving it.
                                    // A task's main is its own chat alone, with no strip.
                                    barOverlay
                                    barHidden={taskPanes !== undefined || groupTabs.length <= 1}
                                    // A chat runs to the pane's top edge with the strip
                                    // or without it, so a second tab arriving over it
                                    // moves none of its rows.
                                    barFloat={taskPanes !== undefined || mainConversationShown}
                                    tabSizing="content"
                                    closePresentation="overlay"
                                    overflowFade
                                    size="medium"
                                    closeLabel={t().app.tabs.close}
                                    closeShortcut={APP_SHORTCUTS.tabClose}
                                    onClose={tabCloseRequest}
                                    onDoubleClick={(tabId) => {
                                        const file = groupFileTabs.find((tab) => tab.id === tabId);
                                        if (file)
                                            props.workspace.fileOpen(
                                                file.groupId,
                                                file.path,
                                                file.kind,
                                            );
                                    }}
                                    // A task's main tabs keep the order they opened in.
                                    {...(taskPanes !== undefined
                                        ? {}
                                        : {
                                              onReorder: (tabIds: readonly string[]) => {
                                                  // A detached subagent has no place in the
                                                  // order, so it is taken out of both sides of
                                                  // the comparison rather than dragged into one.
                                                  const orderable = (ids: readonly string[]) =>
                                                      ids.filter(
                                                          (id) => id !== detachedConversationId,
                                                      );
                                                  const move = sidebarReorderMove(
                                                      orderable(groupTabs.map((tab) => tab.id)),
                                                      orderable(tabIds),
                                                  );
                                                  if (!move) return;
                                                  props.workspace.tabReorder(move.id, move.afterId);
                                              },
                                          })}
                                    onSelect={(tabId) => {
                                        if (openReview?.id === tabId) {
                                            props.workspace.reviewOpen(openGroup.id);
                                            return;
                                        }
                                        const file = groupFileTabs.find((tab) => tab.id === tabId);
                                        if (file) {
                                            props.onFileSelect(
                                                file.groupId,
                                                props.chatId,
                                                file.path,
                                                file.kind,
                                            );
                                            return;
                                        }
                                        if (mainTools.some((tab) => tab.id === tabId)) {
                                            props.workspace.mainViewSelect(tabId);
                                            return;
                                        }
                                        props.onChatSelect(openGroup.id, tabId);
                                    }}
                                    // Pointing at a session tab loads its conversation, so that
                                    // selecting it shows the conversation at once.
                                    onIntent={(tabId) => {
                                        if (openReview?.id === tabId) return;
                                        if (groupFileTabs.some((tab) => tab.id === tabId)) return;
                                        if (mainTools.some((tab) => tab.id === tabId)) return;
                                        props.workspace.conversationPrefetch(
                                            tabId as HappyAgentSessionId,
                                        );
                                    }}
                                    onTransfer={(tabId) => {
                                        const artifact = mainTools.find(
                                            (tab) => tab.id === tabId && tab.kind === "artifact",
                                        );
                                        if (artifact?.kind === "artifact") {
                                            props.workspace.artifactPlacementUpdate(
                                                tabId,
                                                "panel",
                                                props.artifacts
                                                    ? artifactVersionOnScreen(
                                                          props.artifacts.tabViewer(tabId),
                                                          artifact.artifactId,
                                                          artifact.version,
                                                      )
                                                    : artifact.version,
                                            );
                                            return;
                                        }
                                        const file = groupFileTabs.find((tab) => tab.id === tabId);
                                        const selected = workspace.activeMainViewId === tabId;
                                        props.workspace.viewPlacementUpdate(tabId, "panel");
                                        // Moving the addressed file beside the session
                                        // uncovers that session in the main region, so
                                        // its address must stop claiming the file is
                                        // still selected there.
                                        if (file && selected)
                                            props.onChatSelect(openGroup.id, props.chatId, true);
                                    }}
                                    // A session is what the address names, so it stays
                                    // where the address points; a diff is two revisions
                                    // read together and the panel's viewer reads one
                                    // file, so it has nowhere over there to land; and a
                                    // file with text that has not been written back
                                    // keeps its edit rather than its place.
                                    transferable={(tab) =>
                                        mainTools.some((entry) => entry.id === tab.id) ||
                                        groupFileTabs.some(
                                            (entry) =>
                                                entry.id === tab.id &&
                                                entry.kind !== "diff" &&
                                                entry.draft === undefined &&
                                                !entry.saving,
                                        )
                                    }
                                    transferTargets={mainTransferTargets()}
                                    tabMenuItems={(tab) => {
                                        // A chat's tab is its agent: it offers the agent's
                                        // link and its row in the sidebar, and no sweeps.
                                        // The detached subagent's runner owns it, so it
                                        // offers only the link.
                                        if (tabAgentLink(tab.id) !== undefined)
                                            return [
                                                ...(props.onChatWindowOpen
                                                    ? [chatWindowOpenMenuItem()]
                                                    : []),
                                                agentLinkCopyMenuItem(tabAgentNoun(tab.id)),
                                                ...(tab.id === detachedConversationId ||
                                                !props.onSidebarReveal
                                                    ? []
                                                    : [agentTabSidebarRevealItem()]),
                                            ];
                                        const revealed: MenuItem[] =
                                            fileReveal !== undefined &&
                                            groupFileTabs.some((entry) => entry.id === tab.id)
                                                ? [fileTabRevealItem(), { kind: "separator" }]
                                                : [];
                                        const index = sweepableTabs.findIndex(
                                            (entry) => entry.id === tab.id,
                                        );
                                        if (index < 0) return [];
                                        return [
                                            ...revealed,
                                            ...tabStripMenu(
                                                index,
                                                sweepableTabs.length - index - 1,
                                            ),
                                        ];
                                    }}
                                    onTabMenuSelect={(tab, actionId) => {
                                        if (actionId === MENU_CHAT_WINDOW_OPEN) {
                                            props.onChatWindowOpen?.(openGroup.id, tab.id);
                                            return;
                                        }
                                        if (actionId === MENU_AGENT_LINK_COPY) {
                                            const link = tabAgentLink(tab.id);
                                            if (link !== undefined)
                                                void navigator.clipboard?.writeText(link);
                                            return;
                                        }
                                        if (actionId === agentTabSidebarRevealItem().id) {
                                            props.onSidebarReveal?.(openGroup.id, tab.id);
                                            return;
                                        }
                                        if (actionId === fileTabRevealItem().id) {
                                            const file = groupFileTabs.find(
                                                (entry) => entry.id === tab.id,
                                            );
                                            if (file) fileTabReveal(file)?.path(file.path);
                                            return;
                                        }
                                        const ids = sweepableTabs.map((entry) => entry.id);
                                        const index = ids.indexOf(tab.id);
                                        if (index < 0) return;
                                        if (actionId === TAB_MENU_CLOSE) {
                                            tabCloseRequest(tab.id);
                                        } else if (actionId === TAB_MENU_CLOSE_OTHERS) {
                                            groupTabsClose(
                                                ids.filter((id) => id !== tab.id),
                                                tab.id,
                                            );
                                        } else if (actionId === TAB_MENU_CLOSE_LEFT) {
                                            groupTabsClose(ids.slice(0, index), tab.id);
                                        } else if (actionId === TAB_MENU_CLOSE_RIGHT) {
                                            groupTabsClose(ids.slice(index + 1), tab.id);
                                        } else if (actionId === TAB_MENU_CLOSE_ALL) {
                                            groupTabsClose(ids);
                                        }
                                    }}
                                    tabs={taskPanes ? [] : groupTabs}
                                >
                                    {/* The whole content area accepts a tab dragged out
                                of the panel, so the reader aims at where the
                                thing will be rather than at a stripe. */}
                                    <TransferZone
                                        icon="panel-collapse"
                                        id={TRANSFER_ZONE_MAIN}
                                        label={t().app.view.openInMain}
                                    >
                                        <DeferredPane
                                            current={
                                                displayedMainTool
                                                    ? undefined
                                                    : activeReview
                                                      ? {
                                                            id: activeReview.id,
                                                            content: mainReviewBody(activeReview),
                                                        }
                                                      : displayedFile
                                                        ? {
                                                              id:
                                                                  displayedFile.displayedPresentationId ??
                                                                  displayedFile.presentationId,
                                                              content: mainFileBody(displayedFile),
                                                          }
                                                        : openConversationView
                                                          ? // Drawn among the kept views below.
                                                            undefined
                                                          : {
                                                                id: `conversation:${openGroup.id}:empty`,
                                                                content: mainConversationBody,
                                                            }
                                            }
                                            fallback={
                                                <EmptyState
                                                    animation="snail"
                                                    description={
                                                        t().app.view.fileOpeningDescription
                                                    }
                                                    icon="doc"
                                                    size="panel"
                                                    title={t().app.view.openingFile}
                                                />
                                            }
                                            onReveal={props.workspace.mainViewDisplay}
                                            pending={
                                                pendingFile
                                                    ? (() => {
                                                          const readyOnCommit =
                                                              connectionRefusal !== undefined ||
                                                              pendingFile.document.type !==
                                                                  "loading";
                                                          return {
                                                              id: pendingFile.presentationId,
                                                              ready: readyOnCommit,
                                                              render: () =>
                                                                  mainFileBody(pendingFile),
                                                          };
                                                      })()
                                                    : undefined
                                            }
                                            // The conversations and tabs left most
                                            // recently stay mounted whichever is on
                                            // screen, under one lifetime.
                                            persistent={
                                                <>
                                                    <HappyAgentMainViews
                                                        {...(mainToolView === undefined
                                                            ? {}
                                                            : { tool: mainToolView })}
                                                        open={
                                                            openConversationView &&
                                                            props.chatId !== undefined
                                                                ? {
                                                                      // Named by what the body draws,
                                                                      // so a view and its content agree
                                                                      // while the address catches up.
                                                                      id:
                                                                          conversation.type ===
                                                                          "ready"
                                                                              ? conversation.value
                                                                                    .conversationId
                                                                              : props.chatId,
                                                                      content: mainConversationBody,
                                                                      ready:
                                                                          conversation.type !==
                                                                              "ready" ||
                                                                          (conversation.value
                                                                              .ready &&
                                                                              conversation.value
                                                                                  .standIn !==
                                                                                  true),
                                                                  }
                                                                : undefined
                                                        }
                                                        shown={mainConversationShown}
                                                        workspace={props.workspace}
                                                    />
                                                </>
                                            }
                                        />
                                    </TransferZone>
                                </TabbedPane>
                            )}
                        </>
                    ) : (
                        <>
                            {/* With no project open there is no tab strip, so this side of
                        the window would have no lane to drag it by. */}
                            {desktop ? <WindowDragRegion /> : null}
                            {/* No banner for an unreachable Happy Agent here either. The sidebar
                        footer is the window's one account
                        of the machine being out of touch, and this screen has
                        nothing to add to it: what it offers already goes quiet
                        on `availability`, below. */}
                            {refusedCreate ? (
                                // This address was a workspace being made until Happy Agent
                                // refused it. Saying "no project open" here would leave
                                // the reader to work out for themselves that the row they
                                // just watched appear and vanish was never created.
                                <WorkspaceLifecycleNotice
                                    detail={refusedCreate.message}
                                    // The name every worktree Happy asks for is created
                                    // under. Happy Agent never gave this one a record, so the
                                    // name the request carried is the only one there is.
                                    name="Workspace"
                                    phase="refused"
                                />
                            ) : /* Keep project setup in the main empty pane: the sidebar
                           explains why it is empty without repeating this action. */
                            props.workspacesUnavailable ? (
                                <EmptyState
                                    description={t().app.view.nothingOpenDescription}
                                    icon="chat"
                                    size="panel"
                                    title={t().app.view.nothingOpen}
                                />
                            ) : (
                                <EmptyState
                                    {...(availability.online
                                        ? {
                                              action: {
                                                  label: t().app.view.addProject,
                                                  icon: "plus" as const,
                                                  onClick: () => props.workspace.projectAdd(),
                                              },
                                          }
                                        : {})}
                                    description={t().app.view.noProjectOpenDescription}
                                    icon="files"
                                    size="panel"
                                    title={t().app.view.noProjectOpen}
                                />
                            )}
                        </>
                    )
                }
            />
        </HappyAgentWorkspaceContexts>
    );
}

/**
 * What a workspace's views read from around them: where a file reveals and
 * saves, and the editors' host.
 */
function HappyAgentWorkspaceContexts(props: {
    editorHost: ArtifactEditorHost | undefined;
    fileDownload: FileDownload | undefined;
    fileReveal: FileReveal | undefined;
    /** Where what the workspace's transcripts show opens. */
    peekLinks?: PeekLinks;
    children: ReactNode;
}) {
    return (
        <ArtifactEditorContext value={props.editorHost}>
            <FileRevealContext.Provider value={props.fileReveal}>
                <FileDownloadContext.Provider value={props.fileDownload}>
                    <PeekLinksContext value={props.peekLinks}>{props.children}</PeekLinksContext>
                </FileDownloadContext.Provider>
            </FileRevealContext.Provider>
        </ArtifactEditorContext>
    );
}

function happyAgentFileRevalidationBanner(
    error: { readonly message: string } | undefined,
): ReactNode {
    return error ? (
        <Banner tone="warning" title={t().app.view.fileStale}>
            {t().app.view.showingLastLoaded({ error: error.message })}
        </Banner>
    ) : null;
}

/**
 * What a file tab has to say about itself before its content: that the bytes
 * on screen may be stale, and that the last save did not happen. A refused
 * write is the louder of the two — the edit is still only in this window — so
 * it is stated first.
 */
function happyAgentFileNotices(file: HappyAgentFileTabSnapshot): ReactNode {
    if (file.saveError === undefined)
        return happyAgentFileRevalidationBanner(file.revalidationError);
    return (
        <>
            <Banner tone="danger" title={t().app.view.couldNotSaveThisFile}>
                {t().app.view.editKept({ error: file.saveError.message })}
            </Banner>
            {happyAgentFileRevalidationBanner(file.revalidationError)}
        </>
    );
}

/** An artifact as a peek shows it, at `version` or following the latest. */
function peekArtifact(
    artifactId: HappyAgentArtifactId,
    version: number | undefined,
): HappyAgentPeekTarget {
    return { kind: "artifact", artifactId, ...(version === undefined ? {} : { version }) };
}

/** Why a file in a peek is only read. */
function peekReadOnly(): string {
    return t().app.view.peekReadOnly;
}

function HappyAgentFileBody(props: {
    appearance: "dark" | "light";
    file: HappyAgentFileTabSnapshot;
    /** Reads and opens the `happy://` links to Happy entities a document carries. */
    entities: MessageReferences;
    /** The file's tab names it, so its content does not name it again. */
    tabNamed?: boolean;
    /**
     * The header of the task pane the file is a tab of. The editor makes it
     * its own one row; anything else the file shows is laid under it.
     */
    pane?: PaneHeaderChrome;
    htmlPreview?: HtmlPreviewRenderer;
    mediaWindow?: MediaWindowOpener;
    mode: HappyAgentFileViewMode;
    /**
     * What the live Git snapshot says happened to this file, when its checkout
     * lists it as changed. It decides whether the change can be read rendered,
     * and marks a created file, which opens as a file, as new.
     */
    change?: HappyAgentGitChangedFile;
    /** Whether long diff lines wrap to the pane or scroll out of it. */
    wrap: boolean;
    /** Re-reads Happy Agent availability when a retained file handler fires. */
    happyAgentOnline: () => boolean;
    /** Addresses a linked file opened from a main-content file tab. */
    onMainFileOpen(
        path: string,
        kind: HappyAgentFileTabKind,
        selection?: HappyAgentFileLineRange,
    ): void;
    /**
     * Opens a file link as a shared tab of the task this file is shown in,
     * reported by whether it could; absent outside a cloud task.
     */
    onTaskFileLinkOpen?: (link: HappyAgentFileLink) => boolean;
    /** Closes the shared tab showing this file, offered where it cannot be read. */
    onUnavailableClose?: () => void;
    /** Why this file cannot be edited or saved, or absent when it can. */
    writeRefusal?: string;
    /** Why the current local draft cannot be persisted to the Happy Agent. */
    saveRefusal?: string;
    /** Review notes on this file, and the one being written if it is on this file. */
    comments: readonly HappyAgentFileComment[];
    commentDraft?: HappyAgentCommentDraft;
    workspace: HappyAgentWorkspaceStore;
}) {
    const { file, workspace } = props;
    const name = file.path.split("/").at(-1) ?? file.path;
    // What the file shows besides its editor, under the pane's header.
    const framed = (content: ReactNode): ReactNode =>
        props.pane === undefined ? (
            content
        ) : (
            <PaneHeader chrome={props.pane} label={name} title={name}>
                {content}
            </PaneHeader>
        );
    /**
     * Opens a file a document links to, on the side the document is being read
     * on. A file followed in the main content lands beside it in the tab strip;
     * one followed in the panel stays in the panel, because the reader is
     * reading the conversation and the panel is where they are reading.
     */
    const linkedFileOpen: FileOpenHandler = (target, selection): void => {
        if (!props.happyAgentOnline()) return;
        const kind = fileTabKind(target);
        // A file read through a link into another workspace names its
        // neighbours in that workspace, so they are followed there too.
        if (file.linked)
            workspace.fileLinkOpen(
                {
                    target: { type: "workspace", workspaceId: file.groupId },
                    path: target,
                    ...(selection === undefined ? {} : { selection }),
                },
                kind,
            );
        else if (file.placement === "panel")
            workspace.fileReferenceOpen(file.groupId, target, kind, selection);
        else props.onMainFileOpen(target, kind, selection);
    };
    /** Follows a `happy://` or `happy-file://` file link the document carries, into the panel. */
    const fileLinkOpen: FileLinkOpenHandler = (link): void => {
        if (props.onTaskFileLinkOpen?.(link) === true) return;
        workspace.fileLinkOpen(link, fileTabKind(link.path));
    };
    // Typing into a document that could never be written back is worse than not
    // offering the editor at all: the reader loses what they typed and learns
    // why only when they try to save it.
    const writable = props.writeRefusal === undefined;
    const saveDisabled = !writable || props.saveRefusal !== undefined;
    if (file.kind === "media")
        return framed(
            <>
                {happyAgentFileRevalidationBanner(file.revalidationError)}
                <HappyAgentFilePreview
                    document={file.document}
                    {...(props.mediaWindow ? { mediaWindow: props.mediaWindow } : {})}
                    key={file.id}
                    path={file.path}
                />
            </>,
        );
    if (
        // A diff whose old side the server cannot give is read as the file it is now.
        (file.kind === "file" || file.kind === "document" || file.kind === "diff") &&
        file.document.type === "ready" &&
        "content" in file.document.value
    ) {
        const content = file.document.value.content;
        const diffUnavailable = file.document.value.diffUnavailable;
        const dirty = file.draft !== undefined && file.draft !== content;
        const text = file.draft ?? content;
        // Saving says nothing; only a refusal is worth a word.
        const status = props.writeRefusal ?? props.saveRefusal;
        const markdownCacheKey =
            file.draft === undefined
                ? markdownHighlightCacheKey(file.path, file.document.value.hash)
                : undefined;
        return (
            <FileEditor
                {...(props.pane === undefined ? {} : { pane: props.pane })}
                banner={
                    diffUnavailable === undefined ? (
                        happyAgentFileNotices(file)
                    ) : (
                        <>
                            <Banner tone="info" title={diffUnavailable}>
                                {t().app.view.showingFileNow}
                            </Banner>
                            {happyAgentFileNotices(file)}
                        </>
                    )
                }
                documentKey={fileDocumentKey(file.id, file.document.value)}
                dirty={dirty}
                {...(file.kind === "document" && props.htmlPreview
                    ? {
                          rendered: (
                              // The page is served from the file on disk, so the
                              // rendered face shows what was saved; the source
                              // face is where an unsaved edit lives until it is.
                              <HtmlPreviewFrame
                                  {...(file.previewError
                                      ? {
                                            failure: {
                                                kind: "address-unavailable" as const,
                                                path: file.path,
                                                detail: file.previewError,
                                            },
                                        }
                                      : {})}
                                  renderContent={props.htmlPreview}
                                  revision={file.revision}
                                  source={file.previewUrl}
                              />
                          ),
                      }
                    : {})}
                {...(filePreviewKind(file.path) === "markdown"
                    ? {
                          rendered: (
                              <MarkdownDocument
                                  /* Whatever the link names — another document,
                                     a picture — follows the same file-open path
                                     as the sidebar. */
                                  onFileOpen={(href, selection) =>
                                      linkedFileOpen(
                                          documentLinkResolve(file.path, href),
                                          selection,
                                      )
                                  }
                                  onFileLinkOpen={fileLinkOpen}
                                  entities={props.entities}
                                  {...(markdownCacheKey === undefined
                                      ? {}
                                      : { cacheKey: markdownCacheKey })}
                                  text={text}
                              />
                          ),
                      }
                    : {})}
                // The file as saved, not an unsaved edit: downloading names a
                // file, and the file is what is on disk.
                onDownload={() =>
                    void fileDownload(file.path, { type: "text", text: content }).catch(
                        () => undefined,
                    )
                }
                onRevert={() => workspace.fileDraftRevert(file.id)}
                onSave={() => {
                    if (!saveDisabled && props.happyAgentOnline())
                        void workspace.fileDraftSave(file.id).catch(() => undefined);
                }}
                onValueChange={(value) => workspace.fileDraftUpdate(file.id, value)}
                onWrapChange={(wrap) => workspace.fileViewWrapUpdate(wrap)}
                path={file.path}
                pathShown={props.tabNamed !== true}
                readOnly={file.saving || !writable}
                {...(file.reveal === undefined ? {} : { reveal: file.reveal })}
                saveDisabled={saveDisabled}
                saving={file.saving}
                {...(status === undefined ? {} : { status })}
                {...(props.change?.status === "added" || props.change?.status === "untracked"
                    ? {
                          created: true,
                          stats: {
                              added: props.change.addedLines ?? 0,
                              removed: props.change.deletedLines ?? 0,
                          },
                      }
                    : {})}
                value={text}
                wrap={props.wrap}
            />
        );
    }
    if (
        file.kind === "diff" &&
        file.document.type === "ready" &&
        "oldContent" in file.document.value
    ) {
        const change = file.document.value;
        // An untouched tab shows what was read; once edited it shows what was
        // typed, which is the only copy of it there is.
        const current = file.draft ?? change.newContent;
        const oldCacheKey =
            file.draft !== undefined || change.oldHash === undefined
                ? undefined
                : `d:old:${file.groupId}:${change.oldHash}:${fileHighlightLanguageKey(change.oldPath)}`;
        const newCacheKey =
            file.draft === undefined && change.hash !== undefined
                ? `d:new:${file.groupId}:${change.hash}:${fileHighlightLanguageKey(file.path)}`
                : undefined;
        return framed(
            <>
                {happyAgentFileNotices(file)}
                <ChangedFileDiff
                    appearance={props.appearance}
                    documentKey={fileDocumentKey(file.id, file.document.value)}
                    key={`${file.id}:${file.kind}`}
                    mode={props.mode}
                    {...(newCacheKey === undefined ? {} : { newCacheKey })}
                    newContent={current}
                    {...(oldCacheKey === undefined ? {} : { oldCacheKey })}
                    oldContent={change.oldContent}
                    oldPath={change.oldPath}
                    {...(writable
                        ? {
                              onContentChange: (content: string) =>
                                  workspace.fileDraftUpdate(file.id, content),
                              onSave: () => {
                                  if (!saveDisabled && props.happyAgentOnline())
                                      void workspace.fileDraftSave(file.id).catch(() => undefined);
                              },
                          }
                        : {})}
                    saveDisabled={saveDisabled}
                    {...(writable
                        ? {
                              // Notes are about this file, so only this file's
                              // ones are drawn; the rest belong to their own
                              // tabs and travel together only when sent.
                              comments: props.comments.map((comment) => ({
                                  id: comment.id,
                                  lineNumber: comment.anchor.lineNumber,
                                  side: comment.anchor.side,
                                  text: comment.text,
                                  stale: comment.stale,
                              })),
                              ...(props.commentDraft === undefined
                                  ? {}
                                  : {
                                        commentDraft: {
                                            lineNumber: props.commentDraft.anchor.lineNumber,
                                            side: props.commentDraft.anchor.side,
                                            text: props.commentDraft.text,
                                        },
                                    }),
                              onCommentDraftOpen: (
                                  lineNumber: number,
                                  side: "deletions" | "additions",
                              ) =>
                                  workspace.commentDraftOpen({
                                      path: file.path,
                                      lineNumber,
                                      side,
                                      ...(change.hash === undefined ? {} : { hash: change.hash }),
                                  }),
                              onCommentDraftUpdate: (text: string) =>
                                  workspace.commentDraftUpdate(text),
                              onCommentDraftCancel: () => workspace.commentDraftCancel(),
                              onCommentDraftSubmit: () => workspace.commentDraftSubmit(),
                              onCommentRemove: (commentId: string) =>
                                  workspace.commentRemove(commentId as HappyAgentCommentId),
                          }
                        : {})}
                    onModeChange={(mode) => workspace.fileViewModeUpdate(mode)}
                    onWrapChange={(wrap) => workspace.fileViewWrapUpdate(wrap)}
                    {...(changedFileRenderedDiffOffered(file.path, props.change?.status)
                        ? {
                              renderedDiff: (
                                  <HappyAgentChangedFileRenderedDiff
                                      after={current}
                                      before={change.oldContent}
                                      // A link in the document follows the same
                                      // file-open path the preview's links do.
                                      onFileOpen={(href, selection) => {
                                          if (props.saveRefusal !== undefined) return;
                                          linkedFileOpen(
                                              documentLinkResolve(file.path, href),
                                              selection,
                                          );
                                      }}
                                      onFileLinkOpen={fileLinkOpen}
                                      entities={props.entities}
                                  />
                              ),
                          }
                        : {})}
                    wrap={props.wrap}
                    // A change that deleted the file left no copy to look at, which
                    // the read reports by having no working-tree identity for it.
                    // Preview is then not offered rather than offered over nothing.
                    {...(change.hash === undefined
                        ? {}
                        : {
                              preview: (
                                  <HappyAgentChangedFilePreview
                                      entities={props.entities}
                                      file={file}
                                      onFileOpen={linkedFileOpen}
                                      onFileLinkOpen={fileLinkOpen}
                                      openDisabled={props.saveRefusal !== undefined}
                                      text={current}
                                      // The file's characters, where they can be
                                      // written: the same editor the file's own
                                      // tab uses, so reading a change and fixing
                                      // what it says are one place.
                                      {...(writable
                                          ? {
                                                editor: (
                                                    <CodeEditor
                                                        className="happy-changed-file-editor"
                                                        documentKey={fileDocumentKey(
                                                            file.id,
                                                            file.document.value,
                                                        )}
                                                        name={file.path}
                                                        onSave={() => {
                                                            if (
                                                                !saveDisabled &&
                                                                props.happyAgentOnline()
                                                            )
                                                                void workspace
                                                                    .fileDraftSave(file.id)
                                                                    .catch(() => undefined);
                                                        }}
                                                        onValueChange={(content) =>
                                                            workspace.fileDraftUpdate(
                                                                file.id,
                                                                content,
                                                            )
                                                        }
                                                        readOnly={file.saving}
                                                        value={current}
                                                        wrap={props.wrap}
                                                    />
                                                ),
                                            }
                                          : {})}
                                  />
                              ),
                          })}
                    path={file.path}
                    pathShown={props.tabNamed !== true}
                    saving={file.saving}
                />
            </>,
        );
    }
    if (file.document.type === "error")
        return framed(
            <EmptyState
                {...(props.saveRefusal === undefined
                    ? {
                          action: {
                              label: t().common.action.retry,
                              icon: "arrow-right" as const,
                              onClick: () => {
                                  if (props.happyAgentOnline()) workspace.fileRetry(file.id);
                              },
                          },
                      }
                    : {})}
                description={file.document.error.message}
                icon="doc"
                {...(props.onUnavailableClose
                    ? {
                          secondaryAction: {
                              label: t().app.tabs.close,
                              onClick: props.onUnavailableClose,
                          },
                      }
                    : {})}
                size="panel"
                title={t().app.view.fileUnavailable}
            />,
        );
    if (props.saveRefusal)
        return framed(
            <EmptyState
                description={props.saveRefusal}
                icon="link"
                size="panel"
                title={t().app.view.fileUnavailableOffline}
            />,
        );

    return framed(
        <EmptyState
            animation="snail"
            description={
                file.kind === "file" ? t().app.view.readingFile : t().app.view.readingChangedFile
            }
            icon="doc"
            size="panel"
            title={t().app.view.loadingFile}
        />,
    );
}

/**
 * A changed file as it now stands, in the same preview the product opens any
 * file into.
 *
 * The text is the copy already in hand: the changed-file read takes its
 * working-tree side from the same file read that opening an ordinary file uses,
 * so Preview and Edit are looking at one file rather than at two reads of it —
 * including an edit that has been typed and not yet saved. Nothing is fetched
 * here, so switching to Preview cannot land another file's bytes.
 */
/**
 * A changed document read as the change to it: the committed text and the
 * current one — an unsaved edit included — compared as rendered Markdown. It is
 * its own component so the comparison runs only while this view is showing.
 */
function HappyAgentChangedFileRenderedDiff(props: {
    before: string;
    after: string;
    onFileOpen: FileOpenHandler;
    onFileLinkOpen: FileLinkOpenHandler;
    entities: MessageReferences;
}) {
    return (
        <MarkdownDiff
            diff={markdownDiffCompute(props.before, props.after)}
            entities={props.entities}
            onFileLinkOpen={props.onFileLinkOpen}
            onFileOpen={props.onFileOpen}
            // A long document is mostly unchanged, and the reader opened it
            // for the change; a little context stays beside each one.
            unchangedContext={2}
        />
    );
}

function HappyAgentChangedFilePreview(props: {
    file: HappyAgentFileTabSnapshot;
    /** Reads and opens the `happy://` links to Happy entities the document carries. */
    entities: MessageReferences;
    openDisabled: boolean;
    /** Opens a linked file on the side this one is being read on. */
    onFileOpen: FileOpenHandler;
    /** Opens a `happy://` or `happy-file://` file link the document carries, into the panel. */
    onFileLinkOpen: FileLinkOpenHandler;
    text: string;
    /** The file's characters, editable, where this checkout can be written. */
    editor?: ReactNode;
}) {
    const { file } = props;
    // A picture, a recording, or an archive opens as itself rather than as a
    // diff, so a tab of one is not a diff tab and this is reached only by a tab
    // restored from a session that sorted the file differently. Saying the file
    // has no preview beats rendering its bytes as characters.
    const kind = filePreviewKind(file.path);
    const readable = kind === "markdown" || kind === "text";
    const saved =
        file.document.type === "ready" && "newContent" in file.document.value
            ? file.document.value.newContent
            : undefined;
    const cacheKey =
        file.draft === undefined &&
        file.document.type === "ready" &&
        "hash" in file.document.value &&
        file.document.value.hash !== undefined
            ? fileHighlightCacheKey(file.path, file.document.value.hash)
            : undefined;
    return (
        <FilePreview
            content={readable ? { type: "text", text: props.text } : { type: "unavailable" }}
            {...(cacheKey === undefined ? {} : { cacheKey })}
            {...(props.editor === undefined || !readable ? {} : { editor: props.editor })}
            {...(saved === undefined
                ? {}
                : {
                      onDownload: () => fileDownload(file.path, { type: "text", text: saved }),
                  })}
            // A document followed out of the changed list lands beside it as the
            // file itself, the same way one followed out of a file tab does.
            onFileOpen={(href, selection) => {
                if (props.openDisabled) return;
                props.onFileOpen(documentLinkResolve(file.path, href), selection);
            }}
            onFileLinkOpen={props.onFileLinkOpen}
            entities={props.entities}
            path={file.path}
        />
    );
}

/**
 * One workspace file shown rather than edited.
 *
 * The document says where the bytes are rather than carrying them, so the
 * picture element fetches its own source over an ordinary URL. Nothing here
 * holds a browser resource with a lifetime to revoke, and a video's seeks become
 * range requests against the proxy instead of a whole file already in the DOM.
 */
function HappyAgentFilePreview(props: {
    document: HappyAgentFileTabSnapshot["document"];
    mediaWindow?: MediaWindowOpener;
    path: string;
}) {
    const document = props.document;
    if (document.type === "error")
        return (
            <FilePreview
                content={{ type: "error", message: document.error.message }}
                path={props.path}
            />
        );
    // A background revalidation must not replace usable media with a loading
    // face. The request may still fail into the warning banner owned by the
    // surrounding file surface; only a true first load has no content to show.
    if (document.type !== "ready")
        return <FilePreview content={{ type: "loading" }} path={props.path} />;
    const value = document.value;
    if (!("contentType" in value))
        return <FilePreview content={{ type: "unavailable" }} path={props.path} />;
    // A format with no viewer is stated as such rather than rendered as an
    // <img> that will only ever show a broken-image glyph. A model has no media
    // type the hosts agree on, so its name is what says the viewer reads it.
    const kind = filePreviewKind(props.path);
    const showable =
        kind === "model" || (value.contentType !== "application/octet-stream" && kind !== "binary");
    const mediaWindow = props.mediaWindow;
    return (
        <FilePreview
            content={showable ? { type: "url", url: value.url } : { type: "unavailable" }}
            {...(mediaWindow && showable && mediaWindowShowable(kind)
                ? {
                      onMediaWindowOpen: () => mediaWindow({ path: props.path, url: value.url }),
                  }
                : {})}
            // A file with no viewer is still a file, and saving it is often the
            // only thing left to do with it.
            onDownload={() => fileDownload(props.path, { type: "url", url: value.url })}
            onImageCopy={() => imageCopy(value.url)}
            path={props.path}
            size={fileSizeFormat(value.size)}
        />
    );
}

/**
 * A conversation's dock, reading its composer's draft itself.
 *
 * This is the one subscription a keystroke reaches. The surface around it reads
 * the workspace, whose snapshot holds the composer as a source rather than its
 * draft, so typing re-renders this dock and nothing above it. The subscription
 * is synchronous, not frame-coalesced: a controlled textarea must be given its
 * new value inside the input event that produced it, or React puts the old one
 * back and the caret jumps to the end.
 */
function HappyAgentComposerDock(
    props: Omit<ConversationDockProps, "composer" | "attachmentCompressions"> & {
        composer: ComposerSource;
        /** How far large draft videos have got with being made smaller; its own subscription. */
        attachmentCompressions: HappyAgentAttachmentCompressionsStore;
    },
) {
    const { attachmentCompressions: compressionsStore, ...dockProps } = props;
    const composer = useSyncExternalStore(
        props.composer.subscribe,
        props.composer.get,
        props.composer.get,
    );
    const attachmentCompressions = useSyncExternalStore(
        compressionsStore.subscribe,
        compressionsStore.get,
        compressionsStore.get,
    );
    return (
        <ConversationDock
            {...dockProps}
            attachmentCompressions={attachmentCompressions}
            composer={composer}
        />
    );
}

/**
 * The composer of a group that holds no conversation yet: a live input rather
 * than a button, so opening a project or worktree and typing is what starts its
 * first session. It is one surface wherever it stands — alone on a group with
 * nothing open in it at all, or as the body under the tab strip when the only
 * tabs are files and tools — because two of them on one screen would be two
 * places to type the same first message.
 */
/** The Chief of Staff's name on this server, for copy that names it, when the server has one. */
function chiefOfStaffNameProps(chief: HappyAgentChiefOfStaff | null): {
    chiefOfStaffName?: string;
} {
    return chief ? { chiefOfStaffName: chief.name } : {};
}

/**
 * The row under a session's composer: its access mode and speed, then at the
 * far end how much of the window the session has spent. The reader is about
 * to type one more message, and this is where they find out whether it still
 * fits and when to compact. Before the provider's first measurement, the
 * declared window still appears with an empty-state count so the context
 * surface is discoverable.
 */
function sessionFooterBar(
    workspace: HappyAgentWorkspaceStore,
    menus: HappyAgentSessionControlsProps["menus"],
    disabled: boolean,
    online: () => boolean,
    contextGauge: HappyAgentContextGauge | undefined,
    /** Set when the conversation's agent works on this computer, with its name when known. */
    thisComputer?: { readonly name?: string },
): ReactNode {
    return (
        <ComposerFooterBar
            leading={
                <HappyAgentSessionControls
                    disabled={disabled}
                    fields={["permission", "tier"]}
                    menuPlacement="above"
                    variant="ghost"
                    menus={menus}
                    onEffortChange={(effort?: HappyAgentThinkingLevel) => {
                        if (online()) workspace.sessionEffortUpdate(effort);
                    }}
                    onModelChange={(selection: HappyAgentModelSelection) => {
                        if (online()) workspace.sessionModelUpdate(selection);
                    }}
                    onPermissionModeChange={(mode: HappyAgentPermissionMode) => {
                        if (online()) workspace.sessionPermissionModeUpdate(mode);
                    }}
                    onServiceTierChange={(tier?: HappyAgentServiceTier) => {
                        if (online()) workspace.sessionServiceTierUpdate(tier);
                    }}
                />
            }
            trailing={
                thisComputer || contextGauge ? (
                    <>
                        {thisComputer ? <ComposerThisComputer {...thisComputer} /> : null}
                        {contextGauge ? (
                            <ContextMeter
                                approximate={contextGauge.approximate}
                                compactTokens={contextGauge.compactTokens}
                                measured={contextGauge.measured}
                                totalTokens={contextGauge.totalTokens}
                                usedTokens={contextGauge.usedTokens}
                            />
                        ) : null}
                    </>
                ) : undefined
            }
        />
    );
}

function HappyAgentGroupComposer(props: {
    composer: ComposerSource;
    composerNotice?: readonly string[];
    modelUsageWatch?: ComposerModelUsageWatch;
    modelUses?: HappyAgentModelUsesStore;
    /**
     * How that first conversation will be configured, and the options behind
     * those choices. Absent until the model catalog has been read, which is
     * what keeps the composer from waiting on it.
     */
    draftMenus?: HappyAgentMenusSnapshot;
    focusOnType: boolean;
    /** The group being written into. Arriving at another one takes the caret. */
    groupId: string;
    groupName: string;
    /** Reads current transport health when a Happy Agent-backed action is invoked. */
    happyAgentOnline: () => boolean;
    /** Why this Happy Agent cannot accept network actions while the local draft remains editable. */
    unavailable?: string;
    /**
     * The Happy Agent is restarting and takes no new messages until it is back:
     * the draft stays editable, Send is held, and the composer says why.
     */
    restarting?: boolean;
    workspace: HappyAgentWorkspaceStore;
    /** The Chief of Staff bot's live name, while this Happy Agent lists one. */
    chiefOfStaffName?: string;
}) {
    const accountsManage = use(AccountsManageContext);
    const modelUses = useModelUses(props.modelUses);
    const workspace = props.workspace;
    const draftMenus = props.draftMenus;
    const modelsNotConfigured =
        draftMenus?.modelOptions.length === 0 && draftMenus.currentAccount !== "hidden";
    return (
        <ConversationView
            agentAuthor={agentAuthor}
            dock={
                <HappyAgentComposerDock
                    attachmentCompressions={workspace.attachmentCompressions}
                    composer={props.composer}
                    disabled={modelsNotConfigured}
                    disabledNote={modelsNotConfiguredNote()}
                    composerFocusOnType={props.focusOnType && !modelsNotConfigured}
                    // Only the composer that claims stray typing takes the caret, so the
                    // dock over an expanded panel cannot pull it out from under the one
                    // the reader can see.
                    {...(props.focusOnType && !modelsNotConfigured
                        ? { composerFocusKey: props.groupId }
                        : {})}
                    composerPlaceholder={composerPlaceholder(props.groupName)}
                    submitDisabled={props.unavailable !== undefined || props.restarting === true}
                    notice={[
                        ...(props.composerNotice ?? []),
                        ...(props.restarting === true
                            ? agentRestartingNotice()
                            : props.unavailable !== undefined
                              ? agentOfflineNotice()
                              : []),
                    ]}
                    // The first message is what creates the session, so its model,
                    // effort, and access mode have to be choosable before it is sent
                    // rather than corrected afterwards. These are the same pickers an
                    // open conversation carries, over the draft instead of a live
                    // session.
                    composerControls={
                        draftMenus ? (
                            <ComposerModelControl
                                {...happyAgentComposerModelControlProps(draftMenus, {
                                    usageWatch: props.modelUsageWatch,
                                    ...(modelUses === undefined ? {} : { uses: modelUses }),
                                    ...(props.chiefOfStaffName === undefined
                                        ? {}
                                        : { chiefOfStaffName: props.chiefOfStaffName }),
                                    onChiefOfStaffAsk: (request) =>
                                        workspace.chiefOfStaffDraftAppend(request),
                                    ...(accountsManage ? { onAccountsManage: accountsManage } : {}),
                                    onEffortChange: (effort?: HappyAgentThinkingLevel) =>
                                        workspace.sessionEffortUpdate(effort),
                                    onModelChange: (selection: HappyAgentModelSelection) =>
                                        workspace.sessionModelUpdate(selection),
                                })}
                            />
                        ) : undefined
                    }
                    composerFooterControl={
                        draftMenus ? (
                            <ComposerFooterBar
                                leading={
                                    <HappyAgentSessionControls
                                        disabled={modelsNotConfigured}
                                        fields={["permission", "tier"]}
                                        menuPlacement="above"
                                        variant="ghost"
                                        menus={draftMenus}
                                        onEffortChange={(effort?: HappyAgentThinkingLevel) =>
                                            workspace.sessionEffortUpdate(effort)
                                        }
                                        onModelChange={(selection: HappyAgentModelSelection) =>
                                            workspace.sessionModelUpdate(selection)
                                        }
                                        onPermissionModeChange={(mode: HappyAgentPermissionMode) =>
                                            workspace.sessionPermissionModeUpdate(mode)
                                        }
                                        onServiceTierChange={(tier?: HappyAgentServiceTier) =>
                                            workspace.sessionServiceTierUpdate(tier)
                                        }
                                    />
                                }
                            />
                        ) : undefined
                    }
                    // The Happy Agent's global skills, which the first message
                    // may run before the conversation's own agent exists.
                    onCommandInvoke={
                        !modelsNotConfigured && props.unavailable === undefined
                            ? (commandId) => {
                                  if (props.happyAgentOnline())
                                      workspace.composerCommandInvoke(commandId);
                              }
                            : undefined
                    }
                    onComposerAttachmentRemove={(attachmentId) =>
                        workspace.composerAttachmentRemove(attachmentId)
                    }
                    onComposerAttachmentsSelect={(files, origin) =>
                        workspace.composerAttachmentsAdd(files, origin)
                    }
                    onComposerFocusChange={(focused) =>
                        workspace.composerFocusUpdate(props.composer.get().scopeId, focused)
                    }
                    onComposerSend={() => {
                        if (!modelsNotConfigured && props.happyAgentOnline()) {
                            modelUseRecord(props.modelUses, draftMenus, props.composer);
                            workspace.composerTextSubmit();
                        }
                    }}
                    onComposerValueChange={(value) =>
                        workspace.composerTextUpdate(props.composer.get().scopeId, value)
                    }
                />
            }
            entries={NO_ENTRIES}
        />
    );
}

/** The open conversation's materialization states, inside the directory's tabs. */
/** What a New Tab writing to a channel or person makes of a draft's composer. */
type ComposerOverride = {
    readonly placeholder: string;
    readonly footer: ReactNode;
    readonly submitDisabled: boolean;
    readonly onSend: (text: string) => void;
};

function HappyAgentConversationBody(props: {
    /** Opens a bug report about a message that failed to display, prefilled with what names it. */
    onInvalidMessageReport?: (
        sessionId: string,
        messageId: string,
        errors: readonly string[],
    ) => void;
    /**
     * The instance this machine's health named, which a link naming an
     * instance must match to resolve here; absent while it has not said.
     */
    instanceId: string | undefined;
    /** A Happy Cloud server's web origin: its links leave the app as links into it. */
    webOrigin: string | undefined;
    activitySelected: boolean;
    /** The machine's artifacts, which the transcript's references name. */
    artifacts?: HappyAgentArtifacts;
    /** Opens an artifact beside the conversation in its place's own way, such as a task's shared tab. */
    onArtifactBeside?: (artifactId: HappyAgentArtifactId, version?: number) => void;
    /** The agents, workspaces, and projects the transcript's references can name. */
    referenceEntities: MessageReferenceEntities;
    /** The Chief of Staff bot's live name, while this Happy Agent lists one. */
    chiefOfStaffName?: string;
    /** Opens a group a reference names, on one of its conversations or where it was left. */
    onReferenceGroupOpen: (groupId: HappyAgentGroupId, agentId?: string) => void;
    /** The Surfaces the transcript's references can name, and where one opens. */
    referenceSurfaces?: MessageReferenceSurfaces;
    /** The handbook pages links in the transcript can name, and where one opens. */
    referenceHandbook?: MessageHandbookPages;
    /** Opens a person's profile, from their name, face, or a mention of them. */
    onPersonOpen?: (userId: string) => void;
    modelUsageWatch?: ComposerModelUsageWatch;
    modelUses?: HappyAgentModelUsesStore;
    /** The Happy Cloud account a chat runs on, which its model picker shows and moves. */
    cloudChatAccountOf?:
        | ((agentId: string) => HappyAgentCloudChatAccountStore | undefined)
        | undefined;
    /** Happy Cloud's providers, whose credentials the picker moves a chat between. */
    cloudProviders?: HappyAgentCloudProvidersStore | undefined;
    conversation: HappyAgentWorkspaceSnapshot["conversation"];
    emptyContent?: ReactNode;
    focusOnType: boolean;
    groupId: string;
    groupName: string;
    now: number;
    /**
     * Something to say about the place this conversation is happening in, held
     * above every message in it. A workspace's own first conversation exists
     * before its checkout does, so this is where the reader watches that
     * checkout being prepared — while the transcript, the empty state, and the
     * composer underneath all behave exactly as they otherwise would.
     */
    notice?: ReactNode;
    /** Workspace context kept directly above the input, including when it is disabled. */
    composerNotice?: readonly string[];
    /** Starts a session here, when this workspace can host one. */
    onCreate?: () => void;
    onChatSelect: HappyAgentWorkspaceSurfaceProps["onChatSelect"];
    onFileOpen: FileOpenHandler;
    /** Opens a file a `happy://` or `happy-file://` file link names in another workspace, beside this one. */
    onFileLinkOpen: FileLinkOpenHandler;
    /** Opens a web link a message carries where its context menu asked for it. */
    onLinkOpen: LinkOpenHandler;
    /** Which of the two places a plain click on a link goes, marked in its menu. */
    linkOpenDefault: LinkOpenPlacement;
    readOnly: boolean;
    /** Reads current transport health when a Happy Agent-backed action is invoked. */
    happyAgentOnline: () => boolean;
    /** Why the input is closed, said in the words of whatever closed it. */
    readOnlyReason?: string;
    /** Why this Happy Agent cannot currently accept network actions. */
    unavailable?: string;
    /**
     * The Happy Agent is restarting and takes no new messages until it is back:
     * the draft stays editable, Send is held, and the composer says why.
     */
    restarting?: boolean;
    /**
     * Whether a run already going here may be stopped. Separate from `readOnly`
     * on purpose: a checkout that has gone away closes the input, but the run
     * inside it is a process the host owns and the reader must still be able to
     * end it. Only a subagent's own runner takes Stop away, because that run
     * belongs to the parent that started it.
     */
    /**
     * In an automaton's chat, since when a person's message waits for its
     * reply: the one thing its working line shows, since its agent never stops.
     */
    automatonReplyPending?: { readonly since: number } | null;
    /** Told when the reader sends in an automaton's chat, so the wait shows at once. */
    onAutomatonSend?: () => void;
    canAbort: boolean;
    /** Why this conversation may not be written into, or absent when it may. */
    writeRefusal?: string;
    viewerId: string;
    workspace: HappyAgentWorkspaceStore;
    /** See `HappyAgentConversationSurface`'s. */
    composerOverride?: ComposerOverride;
}) {
    const conversation = props.conversation;
    if (conversation.type === "ready")
        return (
            <HappyAgentConversationSurface
                {...(props.automatonReplyPending === undefined
                    ? {}
                    : { automatonReplyPending: props.automatonReplyPending })}
                {...(props.onAutomatonSend ? { onAutomatonSend: props.onAutomatonSend } : {})}
                instanceId={props.instanceId}
                webOrigin={props.webOrigin}
                activitySelected={props.activitySelected}
                {...(props.artifacts ? { artifacts: props.artifacts } : {})}
                {...(props.onArtifactBeside ? { onArtifactBeside: props.onArtifactBeside } : {})}
                referenceEntities={props.referenceEntities}
                {...(props.chiefOfStaffName === undefined
                    ? {}
                    : { chiefOfStaffName: props.chiefOfStaffName })}
                onReferenceGroupOpen={props.onReferenceGroupOpen}
                {...(props.referenceSurfaces ? { referenceSurfaces: props.referenceSurfaces } : {})}
                {...(props.referenceHandbook ? { referenceHandbook: props.referenceHandbook } : {})}
                {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
                modelUsageWatch={props.modelUsageWatch}
                modelUses={props.modelUses}
                cloudChatAccountOf={props.cloudChatAccountOf}
                cloudProviders={props.cloudProviders}
                conversation={conversation.value}
                emptyContent={props.emptyContent}
                focusOnType={props.focusOnType}
                groupId={props.groupId}
                groupName={props.groupName}
                composerNotice={props.composerNotice}
                {...(props.notice === undefined ? {} : { notice: props.notice })}
                now={props.now}
                {...(props.onCreate === undefined ? {} : { onNewChat: props.onCreate })}
                {...(props.onInvalidMessageReport === undefined
                    ? {}
                    : { onInvalidMessageReport: props.onInvalidMessageReport })}
                onChatSelect={props.onChatSelect}
                onFileOpen={props.onFileOpen}
                onFileLinkOpen={props.onFileLinkOpen}
                onLinkOpen={props.onLinkOpen}
                linkOpenDefault={props.linkOpenDefault}
                canAbort={props.canAbort}
                readOnly={props.readOnly}
                happyAgentOnline={props.happyAgentOnline}
                {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
                {...(props.restarting === true ? { restarting: true } : {})}
                {...(props.readOnlyReason === undefined
                    ? {}
                    : { readOnlyReason: props.readOnlyReason })}
                {...(props.writeRefusal === undefined ? {} : { writeRefusal: props.writeRefusal })}
                {...(props.composerOverride ? { composerOverride: props.composerOverride } : {})}
                viewerId={props.viewerId}
                workspace={props.workspace}
            />
        );
    if (conversation.type === "loading" && props.unavailable !== undefined)
        return (
            <EmptyState
                description={t().app.view.sessionLoadsAfterReconnect({ reason: props.unavailable })}
                icon="link"
                size="panel"
                title={t().app.view.sessionWaiting}
            />
        );
    if (conversation.type === "loading")
        return (
            <EmptyState
                animation="snail"
                description={t().app.view.loadingSessionDescription}
                icon="chat"
                size="panel"
                title={t().app.view.loadingSession}
            />
        );
    if (conversation.type === "error")
        return (
            <EmptyState
                {...(props.unavailable === undefined
                    ? {
                          action: {
                              label: t().common.action.retry,
                              icon: "arrow-right" as const,
                              onClick: () => {
                                  if (props.happyAgentOnline()) props.workspace.conversationRetry();
                              },
                          },
                      }
                    : {})}
                description={conversation.error.message}
                icon="shield"
                size="panel"
                title={t().app.view.sessionUnavailable}
            />
        );
    return (
        <EmptyState
            {...(props.onCreate === undefined
                ? {}
                : {
                      action: {
                          label: t().app.menu.newSession,
                          icon: "plus" as const,
                          onClick: props.onCreate,
                      },
                  })}
            // The main screen of the whole application when no work is open: an
            // agent standing by, waiting to be given something to do.
            animation="robot"
            description={t().app.view.noSessionDescription}
            icon="chat"
            size="panel"
            title={t().app.view.noSessionSelected}
        />
    );
}

/**
 * The open conversation, the artifact tab the main content shows, and the
 * ones the workspace keeps behind them, each in a view of its own that stays
 * mounted out of sight. Going back to a kept conversation or artifact shows
 * the view already built for it — its transcript or page, where it was
 * scrolled to, its open rows — and draws it once from what it shows as it is
 * now, instead of building the whole thing again. Conversations and artifacts
 * are kept and let go together, under one budget.
 *
 * Only the view on screen is given content. A kept one stays exactly as it
 * was drawn when it was left and does no work while out of sight, however much
 * it streams; so does the open conversation while a file or tool covers it.
 */
function HappyAgentMainViews(props: {
    /**
     * The conversation the address names, drawn by the surface with everything
     * it knows. Not `ready` until its transcript is read: while it is being
     * acquired, or stands in for one being read back. A switch to it keeps the
     * view left on screen meanwhile, rather than a pane with no transcript in it.
     */
    open: { readonly id: string; readonly content: ReactNode; readonly ready: boolean } | undefined;
    /** Whether the main pane shows the open conversation rather than a file or tool over it. */
    shown: boolean;
    /** The tab the main pane shows over the conversation, drawn by its body. */
    tool?: HappyAgentMainToolView;
    workspace: HappyAgentWorkspaceStore;
}) {
    const { workspace } = props;
    const kept = useSyncExternalStore(
        reactFrameSubscribe(workspace.conversationsRetained),
        workspace.conversationsRetained.get,
        workspace.conversationsRetained.get,
    );
    // Stable for the workspace's lifetime: each view's frame is keyed on it, and
    // a new identity would re-measure the view on screen on every render.
    const viewHide = useCallback(
        (id: string, elements: number) => {
            if (workspace.panel.tabFind(id as HappyAgentPanelTabId) !== undefined)
                workspace.tabViewSizeUpdate(id as HappyAgentPanelTabId, elements);
            else workspace.conversationViewSizeUpdate(id as HappyAgentSessionId, elements);
        },
        [workspace],
    );
    const tool = props.tool;
    const artifactTab = tool?.tab.kind === "artifact" ? tool.tab : undefined;
    // Only an artifact has anything to read before its first frame: a page
    // draws in its own guest, and a terminal or chat from its live store.
    const toolReady = useArtifactViewerReady(
        artifactTab && tool?.artifacts ? tool.artifacts.tabViewer(artifactTab.id) : undefined,
        artifactTab?.artifactId,
        artifactTab?.version,
    );
    const views = [
        ...(props.open ? [props.open] : []),
        ...(tool ? [{ id: tool.tab.id, content: tool.content, ready: toolReady }] : []),
        ...kept.conversationIds
            .filter((conversationId) => conversationId !== props.open?.id)
            .map((conversationId) => ({ id: conversationId })),
        ...kept.mainTabIds
            .filter((tabId) => tabId !== tool?.tab.id)
            .map((tabId) => ({ id: tabId })),
    ];
    const activeId = tool ? tool.tab.id : props.shown && props.open ? props.open.id : undefined;
    return (
        <RetainedViews
            {...(activeId === undefined ? {} : { activeId })}
            onViewHide={viewHide}
            views={views}
        />
    );
}

/** A tab the main content shows over the conversation, with what draws it. */
type HappyAgentMainToolView = {
    readonly tab: HappyAgentPanelTabSnapshot;
    readonly content: ReactNode;
    /** Where an artifact tab reads its artifact from, for its first frame. */
    readonly artifacts?: HappyAgentArtifacts;
};

/**
 * Opens an artifact tab's own viewer on what the tab names, from outside the
 * tab's view, so it reads the artifact while a switch still holds the view
 * being left; and says whether the tab's first frame is ready to be shown.
 * A viewer is opened again only when the tab names something else, so one
 * already on its artifact keeps the version the reader picked there. Without
 * a viewer there is nothing to wait for.
 */
function useArtifactViewerReady(
    viewer: HappyAgentArtifactViewerStore | undefined,
    artifactId: HappyAgentArtifactId | undefined,
    version: number | undefined,
): boolean {
    const named =
        artifactId === undefined ? undefined : `${artifactId}@${String(version ?? "latest")}`;
    // Keyed by the viewer too: switching between two tabs, or two chats' panels,
    // on the same artifact hands over a different viewer that must be opened.
    useDisposableLease(
        viewer && named !== undefined ? `${artifactViewerKey(viewer)}:${named}` : undefined,
        () => {
            if (viewer && artifactId !== undefined && artifactViewersOpened.get(viewer) !== named) {
                artifactViewersOpened.set(viewer, named);
                viewer.artifactOpen(artifactId, version);
            }
            return ARTIFACT_VIEWER_OPENED;
        },
    );
    const viewed = useSyncExternalStore(
        viewer?.subscribe ?? artifactViewerSubscribeNoop,
        viewer?.get ?? artifactViewerNone,
        viewer?.get ?? artifactViewerNone,
    );
    return (
        viewer === undefined ||
        (viewed !== undefined &&
            viewed.artifactId === artifactId &&
            viewed.artifact.type !== "loading" &&
            (viewed.artifact.type !== "ready" || viewed.content.type !== "loading"))
    );
}

/** What each tab viewer was last opened on, so showing its tab again does not open it anew. */
const artifactViewersOpened = new WeakMap<HappyAgentArtifactViewerStore, string | undefined>();
/** A name for each tab viewer, so its lease tells one viewer from another. */
const artifactViewerKeys = new WeakMap<HappyAgentArtifactViewerStore, number>();
let artifactViewerKeyNext = 0;
function artifactViewerKey(viewer: HappyAgentArtifactViewerStore): number {
    let key = artifactViewerKeys.get(viewer);
    if (key === undefined) {
        key = artifactViewerKeyNext++;
        artifactViewerKeys.set(viewer, key);
    }
    return key;
}
/** What opening a tab's viewer leaves to undo: nothing, since the viewer is the tab's. */
const ARTIFACT_VIEWER_OPENED: Disposable = { [Symbol.dispose]: () => undefined };
const artifactViewerSubscribeNoop = () => () => undefined;
const artifactViewerNone = () => undefined;

/** How many of a chat's artifacts the Activity tab lists before its history. */
const FLOATY_ARTIFACTS = 4;

/**
 * Readies a workspace about to be opened to show its work: with uncommitted
 * changes, the panel opens on its Changes listing when the workspace arrives.
 * Without any it opens as it always does.
 */
function workspaceChangesShowOnOpen(
    workspace: HappyAgentWorkspaceStore | undefined,
    group: { readonly id: string; readonly changes?: readonly unknown[] } | undefined,
): void {
    if (!workspace || !group || (group.changes?.length ?? 0) === 0) return;
    workspace.fileScopeUpdate(group.id as HappyAgentGroupId, "changed");
    workspace.panel.filesSelectOnArrival(group.id as HappyAgentGroupId);
}

/**
 * One place a chat changed files, as the floaty lists it. `workspaceId` is a
 * workspace of its own, which the row opens in place of this chat; absent, the
 * place is this chat's own, whose changes the panel beside it lists.
 */
interface WorkFloatyPlace {
    readonly row: WorkFloatyRow;
    readonly workspaceId?: HappyAgentGroupId;
}

/** A project or worktree, by its project's picture and its own name, as its sidebar row reads. */
function workFloatyProjectPlace(
    project: HappyAgentProjectGroup,
    worktree: HappyAgentWorktreeGroup | undefined,
    added: number,
    deleted: number,
): WorkFloatyRow {
    return {
        id: `place:${worktree?.id ?? project.id}`,
        label: worktree ? worktree.name : project.name,
        mark: {
            type: "project",
            label: `Project: ${project.name}`,
            initials: project.name.slice(0, 1).toUpperCase(),
            placeholderSeed: project.id,
            ...(project.kind === "home" ? { icon: "home" as const } : {}),
            ...(project.avatar ? { imageUrl: project.avatar.url } : {}),
        },
        trailing: { type: "changes", added, deleted },
    };
}

/**
 * Where the open group itself changed files: its checkout, as its project and
 * name, when Git keeps a diff of it, and otherwise the folder the
 * conversation's edits went to.
 */
function workFloatyOwnPlace(
    group: OpenGroup,
    projects: readonly HappyAgentProjectGroup[],
    changes: readonly HappyAgentPanelChange[],
    fromGit: boolean,
): WorkFloatyPlace | undefined {
    if (changes.length === 0) return undefined;
    const added = changes.reduce((sum, change) => sum + (change.addedLines ?? 0), 0);
    const deleted = changes.reduce((sum, change) => sum + (change.deletedLines ?? 0), 0);
    const project = fromGit
        ? projects.find(
              (candidate) =>
                  candidate.id === group.id ||
                  candidate.worktrees.some((worktree) => worktree.id === group.id),
          )
        : undefined;
    if (project)
        return {
            row: workFloatyProjectPlace(
                project,
                project.worktrees.find((worktree) => worktree.id === group.id),
                added,
                deleted,
            ),
        };
    const path = group.path.replace(/\/+$/u, "");
    return {
        row: {
            id: `place:${group.id}`,
            label: path.slice(path.lastIndexOf("/") + 1) || group.name,
            mark: { type: "folder" },
            trailing: { type: "changes", added, deleted },
        },
    };
}

/**
 * The checkouts a chat made that hold changes now, each as its project and
 * name. They are the chat's places by the record of who created them.
 */
function workFloatyCreatedPlaces(
    projects: readonly HappyAgentProjectGroup[],
    chatId: string,
    openGroupId: HappyAgentGroupId | undefined,
): readonly WorkFloatyPlace[] {
    return projects.flatMap((project) =>
        project.worktrees
            .filter(
                (worktree) =>
                    worktree.creatorAgentId === chatId &&
                    worktree.id !== openGroupId &&
                    ((worktree.addedLines ?? 0) > 0 || (worktree.deletedLines ?? 0) > 0),
            )
            .map((worktree) => ({
                workspaceId: worktree.id,
                row: workFloatyProjectPlace(
                    project,
                    worktree,
                    worktree.addedLines ?? 0,
                    worktree.deletedLines ?? 0,
                ),
            })),
    );
}

/**
 * Where a changed file listed under a checkout opens: in the open group, as
 * its own file or as what the conversation's edits did to it, or in another
 * workspace of this Happy Agent, which the reader is taken to.
 */
type ChangesFileTarget =
    /** A file of a checkout, read from the folder `groupId` names. */
    | { readonly kind: "open"; readonly groupId: HappyAgentGroupId; readonly path: string }
    | { readonly kind: "edits"; readonly path: string }
    | { readonly kind: "workspace"; readonly groupId: HappyAgentGroupId; readonly path: string };

/**
 * One checkout a task works in, as Changes lists it under its own heading.
 * Each change's `path` is the row's identity in the listing and `displayPath`
 * the path inside the checkout, so two checkouts of one repository never
 * share a row.
 */
interface ChangesCheckoutSection {
    readonly id: string;
    readonly name: string;
    readonly checkout: FileTreeCheckout;
    readonly changes: readonly HappyAgentPanelChange[];
}

/** What Changes lists for a task working in several checkouts, and where each row opens. */
interface ChangesCheckouts {
    readonly sections: readonly ChangesCheckoutSection[];
    readonly targets: ReadonlyMap<string, ChangesFileTarget>;
}

/** A checkout section's line totals, read off its files. */
function changesCheckoutTotals(changes: readonly HappyAgentPanelChange[]): {
    readonly addedLines: number;
    readonly deletedLines: number;
} {
    return {
        addedLines: changes.reduce((sum, change) => sum + (change.addedLines ?? 0), 0),
        deletedLines: changes.reduce((sum, change) => sum + (change.deletedLines ?? 0), 0),
    };
}

/** Where a cloud checkout is: its branch, then the computer it is on where the server says. */
function checkoutDetail(checkout: HappyAgentCheckout): string {
    return [checkout.branch, checkout.computer ?? ""].filter((part) => part !== "").join(" · ");
}

/** A project's picture, as a checkout heading wears it. */
function changesProjectMark(project: HappyAgentProjectGroup): FileTreeCheckout["mark"] {
    return {
        initials: project.name.slice(0, 1).toUpperCase(),
        placeholderSeed: project.id,
        ...(project.kind === "home" ? { icon: "home" as const } : {}),
        ...(project.avatar ? { imageUrl: project.avatar.url } : {}),
    };
}

/** Whether a path the conversation edited lies inside a folder. */
function pathWithin(path: string, folder: string): boolean {
    const base = folder.replace(/\/+$/u, "");
    return base !== "" && path.startsWith(`${base}/`);
}

/**
 * Every checkout the open chat's task works in, each under its own heading,
 * or undefined while it works in no checkout but its own — then Changes lists
 * the open group as it always has.
 *
 * The open group comes first: its Git change, or, in a folder Git does not
 * keep, what the conversation's edits did there. Then, on this machine, each
 * other workspace a chat of the task runs in or created; and on Happy Cloud,
 * each repository its agents checked out. An edit inside one of those is
 * listed under that checkout, not twice.
 */
function changesCheckoutsOf(input: {
    readonly openGroup: OpenGroup;
    readonly projects: readonly HappyAgentProjectGroup[];
    /** The open chat and each subtask under it, with the workspaces they run in. */
    readonly agentIds: ReadonlySet<string>;
    readonly workspaceIds: ReadonlySet<string>;
    readonly cloudCheckouts: readonly HappyAgentCheckout[];
    /** The folder each cloud checkout's agent reads its files from. */
    readonly agentFolder: (agentId: string) => HappyAgentGroupId;
    /** The open chat's agent, whose checkouts are in the open group's own folder. */
    readonly ownAgentId: string | undefined;
    /** The open group's own listing, Git's or the conversation's edits. */
    readonly ownChanges: readonly HappyAgentPanelChange[];
    readonly ownFromGit: boolean;
    readonly cwd: string | undefined;
}): ChangesCheckouts | undefined {
    const sections: ChangesCheckoutSection[] = [];
    const targets = new Map<string, ChangesFileTarget>();
    const others: { readonly path: string; readonly section: ChangesCheckoutSection }[] = [];
    for (const project of input.projects) {
        const places = [
            { group: project, worktree: undefined },
            ...project.worktrees.map((worktree) => ({ group: worktree, worktree })),
        ];
        for (const { group, worktree } of places) {
            if (group.id === input.openGroup.id) continue;
            const ours =
                input.workspaceIds.has(group.id) ||
                (worktree?.creatorAgentId != null && input.agentIds.has(worktree.creatorAgentId));
            if (!ours) continue;
            const prefix = `\u0000checkout\u0000${group.id}/`;
            const changes = (group.changes ?? []).map((change) => {
                const id = `${prefix}${change.path}`;
                targets.set(id, { kind: "workspace", groupId: group.id, path: change.path });
                return { ...change, path: id, displayPath: change.path };
            });
            const section: ChangesCheckoutSection = {
                id: `\u0000checkout\u0000${group.id}`,
                name: project.name,
                checkout: {
                    mark: changesProjectMark(project),
                    ...(worktree ? { detail: worktree.name } : {}),
                    ...changesCheckoutTotals(changes),
                },
                changes,
            };
            others.push({ path: group.path, section });
        }
    }
    for (const checkout of input.cloudCheckouts) {
        if (checkout.status === "failed") continue;
        // A checkout is a folder of its agent's workspace, so its files open
        // there by the path that folder gives them. Another agent's are rows
        // of their own: two agents can check a repository out into folders of
        // the same name.
        const folder = checkout.folder.replace(/\/+$/u, "");
        const groupId = input.agentFolder(checkout.agentId);
        const rowPrefix =
            checkout.agentId === input.ownAgentId ? "" : `\u0000checkout\u0000${checkout.id}/`;
        const changes = (checkout.changes?.files ?? []).map((change) => {
            const path = folder === "" ? change.path : `${folder}/${change.path}`;
            targets.set(`${rowPrefix}${path}`, { kind: "open", groupId, path });
            return { ...change, path: `${rowPrefix}${path}`, displayPath: change.path };
        });
        others.push({
            path: input.cwd === undefined ? folder : `${input.cwd.replace(/\/+$/u, "")}/${folder}`,
            section: {
                id: `\u0000checkout\u0000${checkout.id}`,
                name: checkout.repository.name,
                checkout: {
                    mark: {
                        initials: checkout.repository.name.slice(0, 1).toUpperCase(),
                        placeholderSeed: checkout.repository.id,
                        ...(checkout.repository.avatar
                            ? { imageUrl: checkout.repository.avatar.url }
                            : {}),
                    },
                    ...(checkoutDetail(checkout) === ""
                        ? {}
                        : { detail: checkoutDetail(checkout) }),
                    ...changesCheckoutTotals(changes),
                },
                changes,
            },
        });
    }
    if (others.length === 0) return undefined;
    const own = input.ownFromGit
        ? input.ownChanges
        : input.ownChanges.filter(
              (change) => !others.some((other) => pathWithin(change.path, other.path)),
          );
    if (own.length > 0) {
        const project = input.ownFromGit
            ? input.projects.find(
                  (candidate) =>
                      candidate.id === input.openGroup.id ||
                      candidate.worktrees.some((worktree) => worktree.id === input.openGroup.id),
              )
            : undefined;
        const worktree = project?.worktrees.find(
            (candidate) => candidate.id === input.openGroup.id,
        );
        const folder = input.openGroup.path.replace(/\/+$/u, "");
        for (const change of own)
            targets.set(
                change.path,
                input.ownFromGit
                    ? { kind: "open", groupId: input.openGroup.id, path: change.path }
                    : { kind: "edits", path: change.path },
            );
        sections.push({
            id: `\u0000checkout\u0000${input.openGroup.id}`,
            name: project
                ? project.name
                : folder.slice(folder.lastIndexOf("/") + 1) || input.openGroup.name,
            checkout: {
                mark: project ? changesProjectMark(project) : { initials: "", icon: "folder-open" },
                ...(worktree ? { detail: worktree.name } : {}),
                ...changesCheckoutTotals(own),
            },
            changes: own,
        });
    }
    sections.push(...others.map((other) => other.section));
    return { sections, targets };
}

/** A floaty row that opens an artifact rather than an agent's chat. */
const FLOATY_ARTIFACT_PREFIX = "artifact:";

/**
 * What one chat has published, newest change first. The list beside a chat
 * may have been widened, so the floaty narrows it back to this conversation.
 */
/**
 * Opens a file or link a message carries. An attached document is a page,
 * not a file to save. When it lives in a checkout this workspace reads, it
 * opens the way a document in the file list does — rendered, served from its
 * own folder so its stylesheet and scripts resolve, with the source a toggle
 * away. Only a document the workspace cannot reach falls back to the download
 * the host offered.
 */
function conversationAttachmentOpen(
    workspace: HappyAgentWorkspaceStore,
    online: boolean,
    attachment: Extract<ConversationAttachment, { kind: "linked" }>,
): void {
    if (
        attachment.attachmentKind === "file" &&
        filePreviewKind(attachment.source) === "html" &&
        online &&
        workspace.attachmentFileOpen(attachment.source, "document")
    ) {
        return;
    }
    if (attachment.openUrl) {
        openExternalLink(attachment.openUrl);
        return;
    }
    // A file a Happy Cloud message names is kept by the server
    // behind the reader's sign-in, so it is fetched with it and saved.
    const bytes =
        attachment.attachmentKind === "file"
            ? workspace.attachmentDownload(attachment.source, attachment.name)
            : undefined;
    void bytes
        ?.then((blob) => fileDownload(attachment.name, { type: "blob", blob }))
        // The store has already put the failure up beside the transcript.
        .catch(() => undefined);
}

/**
 * What a right-click on a file in the transcript reaches: the whole file a
 * tool call presented, or a message's attachment from the address the server
 * gave it, else through the reader's sign-in, as opening it would.
 */
function conversationFileActions(workspace: HappyAgentWorkspaceStore): ConversationFileActions {
    return {
        imageCopy,
        textCopy,
        mediaSave: (item) => fileDownload(item.name, { type: "url", url: item.url }),
        attachmentSave: async (attachment) => {
            if (attachment.openUrl) {
                await fileDownload(attachment.name, { type: "url", url: attachment.openUrl });
                return;
            }
            const blob = workspace.attachmentDownload(attachment.source, attachment.name);
            if (blob === undefined) throw new Error("This file can't be saved right now.");
            await fileDownload(attachment.name, { type: "blob", blob: await blob });
        },
    };
}

/**
 * Opens one file a tool call presented. A picture or a recording opens full
 * size over the conversation, stepping through every one it shows; a document
 * or any other file opens in the preview beside it.
 */
function conversationToolMediaOpen(
    workspace: HappyAgentWorkspaceStore,
    entryId: string,
    item: ConversationMediaItem,
    index: number,
): void {
    if (item.kind === "image" || item.kind === "video") workspace.toolImageOpen(entryId, index);
    else workspace.panel.previewOpen(entryId, index);
}

function workFloatyOutputs(
    artifacts: HappyAgentArtifactCatalogSnapshot["artifacts"],
    chatId: string | undefined,
): readonly WorkFloatyRow[] {
    return [...artifacts]
        .filter(
            (artifact) =>
                artifact.status === "active" &&
                (chatId === undefined ||
                    artifact.source?.agentId === chatId ||
                    artifact.updatedSource?.agentId === chatId),
        )
        .sort((left, right) => right.updatedAt - left.updatedAt)
        .map(
            (artifact): WorkFloatyRow => ({
                id: `${FLOATY_ARTIFACT_PREFIX}${artifact.id}`,
                label: artifact.title,
                mark:
                    artifact.thumbnail === null
                        ? { type: "icon", icon: "package" }
                        : {
                              type: "picture",
                              url: artifact.thumbnail.url,
                              ...(artifact.thumbnail.thumbhash === null
                                  ? {}
                                  : { thumbhash: artifact.thumbnail.thumbhash }),
                          },
            }),
        );
}

/** A delegated agent that is still working, or about to be. */
function happyAgentSubagentActive(subagent: SubagentSummary): boolean {
    return subagent.status === "queued" || subagent.status === "running";
}

/**
 * Whether this conversation is working at all: its own turn, or the agents it
 * delegated to and has not outlived. A turn can hand work to a child and end
 * before the child does, and the session is still working while that lasts.
 */
function happyAgentConversationWorking(
    conversation: Pick<HappyAgentConversationSnapshot, "running" | "subagents">,
): boolean {
    return conversation.running || conversation.subagents.some(happyAgentSubagentActive);
}

/**
 * How long this conversation's delegated agents have been working, counted from
 * the first one still going. It is the clock the status line shows once the
 * parent turn has ended and the children have not, so it measures the work that
 * is actually still running rather than the turn that started it.
 *
 * A child whose runner never told us when it started leaves the state without a
 * clock, and the status line then shows the state alone.
 */
function happyAgentDelegatedElapsedMs(
    conversation: Pick<HappyAgentConversationSnapshot, "subagents">,
    now: number,
): number | undefined {
    let startedAt: number | undefined;
    for (const subagent of conversation.subagents) {
        if (!happyAgentSubagentActive(subagent)) continue;
        const since = subagent.activeSince ?? subagent.createdAt;
        if (startedAt === undefined || since < startedAt) startedAt = since;
    }
    return startedAt === undefined ? undefined : Math.max(0, now - startedAt);
}

const CLOUD_CHAT_ACCOUNT_NONE: HappyAgentCloudChatAccountSnapshot = {
    status: "unsupported",
    current: null,
    requested: null,
};
const cloudChatAccountNoop = () => CLOUD_CHAT_ACCOUNT_NONE;
const cloudChatAccountSubscribeNoop = () => () => undefined;

const THIS_COMPUTER_NONE: HappyAgentThisComputerSnapshot = {
    state: { kind: "none" },
    pending: false,
};
const thisComputerNoop = () => THIS_COMPUTER_NONE;
const thisComputerSubscribeNoop = () => () => undefined;

/**
 * The Happy Cloud account the model picker shows a chat on, and moving it: the
 * account asked for until the chat's next exchange takes it, else the one the
 * chat runs on. Undefined where nothing can be picked, as on a cluster without
 * account pinning, so the picker lists the accounts for their usage alone.
 */
function composerCloudAccountOf(
    snapshot: HappyAgentCloudChatAccountSnapshot,
    store: HappyAgentCloudChatAccountStore | undefined,
    providers: HappyAgentCloudProvidersStore | undefined,
    connectionId: string,
    writable: () => boolean,
): HappyAgentComposerModelCloudAccount | undefined {
    if (store === undefined || providers === undefined || snapshot.status !== "ready")
        return undefined;
    const member =
        snapshot.requested?.connectionId === connectionId
            ? snapshot.requested.credentialId
            : snapshot.current?.connectionId === connectionId
              ? snapshot.current.account?.credentialId
              : undefined;
    return {
        member,
        onSelect: (pool, credentialId) => {
            if (!writable()) return;
            if (credentialId === undefined) {
                store.accountRequestWithdraw();
                return;
            }
            const credential = providers
                .get()
                .connections.find((connection) => connection.id === pool)
                ?.credentials?.find((candidate) => candidate.id === credentialId);
            if (credential)
                store.accountRequest({
                    connectionId: pool,
                    vendor: credential.vendor,
                    credentialId,
                });
        },
    };
}

/**
 * A chat's pending GenUI Forms above its composer, read from the window's one
 * forms store. Following the chat reads its forms, and answers go back
 * through the store.
 */
function HappyAgentFormTray(props: {
    store: import("happy-desktop-state").HappyAgentFormRequestsStore;
    agentId: string;
    now: number;
}) {
    const { store, agentId } = props;
    const snapshot = useSyncExternalStore(
        (listener) => {
            const unsubscribe = store.subscribe(listener);
            store.chatOpen(agentId);
            return unsubscribe;
        },
        store.get,
        store.get,
    );
    return (
        <GenUiFormTray
            failures={snapshot.failures}
            forms={happyAgentFormsPending(snapshot.forms.values(), agentId)}
            now={props.now}
            onAnswer={store.formAnswer}
        />
    );
}

function HappyAgentConversationSurface(props: {
    /** Opens a bug report about a message that failed to display, prefilled with what names it. */
    onInvalidMessageReport?: (
        sessionId: string,
        messageId: string,
        errors: readonly string[],
    ) => void;
    /**
     * The instance this machine's health named, which a link naming an
     * instance must match to resolve here; absent while it has not said.
     */
    instanceId: string | undefined;
    /** A Happy Cloud server's web origin: its links leave the app as links into it. */
    webOrigin: string | undefined;
    activitySelected: boolean;
    /** The machine's artifacts, which the transcript's references name. */
    artifacts?: HappyAgentArtifacts;
    /** Opens an artifact beside the conversation in its place's own way, such as a task's shared tab. */
    onArtifactBeside?: (artifactId: HappyAgentArtifactId, version?: number) => void;
    /** The agents, workspaces, and projects the transcript's references can name. */
    referenceEntities: MessageReferenceEntities;
    /** The Chief of Staff bot's live name, while this Happy Agent lists one. */
    chiefOfStaffName?: string;
    /** Opens a group a reference names, on one of its conversations or where it was left. */
    onReferenceGroupOpen: (groupId: HappyAgentGroupId, agentId?: string) => void;
    /** The Surfaces the transcript's references can name, and where one opens. */
    referenceSurfaces?: MessageReferenceSurfaces;
    /** The handbook pages links in the transcript can name, and where one opens. */
    referenceHandbook?: MessageHandbookPages;
    /** Opens a person's profile, from their name, face, or a mention of them. */
    onPersonOpen?: (userId: string) => void;
    modelUsageWatch?: ComposerModelUsageWatch;
    modelUses?: HappyAgentModelUsesStore;
    /** The Happy Cloud account a chat runs on, which its model picker shows and moves. */
    cloudChatAccountOf?:
        | ((agentId: string) => HappyAgentCloudChatAccountStore | undefined)
        | undefined;
    /** Happy Cloud's providers, whose credentials the picker moves a chat between. */
    cloudProviders?: HappyAgentCloudProvidersStore | undefined;
    conversation: HappyAgentConversationSnapshot;
    emptyContent?: ReactNode;
    focusOnType: boolean;
    groupId: string;
    groupName: string;
    /** What to say above every message here; see `HappyAgentConversationBody`. */
    notice?: ReactNode;
    /** Workspace context kept directly above the input, including when it is disabled. */
    composerNotice?: readonly string[];
    now: number;
    /** Starts a fresh session here, offered by a conversation too long to continue. */
    onNewChat?: () => void;
    onChatSelect: HappyAgentWorkspaceSurfaceProps["onChatSelect"];
    /** Opens a file the transcript names, in the panel beside it, at the lines it named. */
    onFileOpen: FileOpenHandler;
    /** Opens a file a `happy://` or `happy-file://` file link names in another workspace, beside this one. */
    onFileLinkOpen: FileLinkOpenHandler;
    /** Opens a web link a message carries where its context menu asked for it. */
    onLinkOpen: LinkOpenHandler;
    /** Which of the two places a plain click on a link goes, marked in its menu. */
    linkOpenDefault: LinkOpenPlacement;
    readOnly: boolean;
    /** Reads current transport health when a Happy Agent-backed action is invoked. */
    happyAgentOnline: () => boolean;
    /** Why the input is closed, said in the words of whatever closed it. */
    readOnlyReason?: string;
    /** Why this Happy Agent cannot currently accept network actions. */
    unavailable?: string;
    /**
     * The Happy Agent is restarting and takes no new messages until it is back:
     * the draft stays editable, Send is held, and the composer says why.
     */
    restarting?: boolean;
    /**
     * Whether a run already going here may be stopped. Separate from `readOnly`
     * on purpose: a checkout that has gone away closes the input, but the run
     * inside it is a process the host owns and the reader must still be able to
     * end it. Only a subagent's own runner takes Stop away, because that run
     * belongs to the parent that started it.
     */
    /**
     * In an automaton's chat, since when a person's message waits for its
     * reply: the one thing its working line shows, since its agent never stops.
     */
    automatonReplyPending?: { readonly since: number } | null;
    /** Told when the reader sends in an automaton's chat, so the wait shows at once. */
    onAutomatonSend?: () => void;
    canAbort: boolean;
    /** Why this conversation may not be written into, or absent when it may. */
    writeRefusal?: string;
    viewerId: string;
    workspace: HappyAgentWorkspaceStore;
    /**
     * A New Tab writing to a channel or person instead of starting the thread:
     * the composer's words, its footer, and what Send does are the New Tab's.
     * The composer is the same box either way, so nothing moves.
     */
    composerOverride?: ComposerOverride;
}) {
    const accountsManage = use(AccountsManageContext);
    const modelUses = useModelUses(props.modelUses);
    const widgets = useConversationWidgets();
    const { conversation, workspace } = props;
    const { delivery } = conversation;
    // The conversation's pinned messages: their rows are marked, and their menus pin and unpin.
    const pinsStore = workspace.messagePins(conversation.conversationId as HappyAgentSessionId);
    const pins = useSyncExternalStore(
        pinsStore?.subscribe ?? PINS_SUBSCRIBE_NONE,
        pinsStore?.get ?? pinsNone,
        pinsStore?.get ?? pinsNone,
    );
    // Whether the reader's own messages were read, by the agent or by people.
    const receiptsStore = workspace.receipts(conversation.conversationId as HappyAgentSessionId);
    const receipts = useReceipts(receiptsStore);
    const automatonChat = conversation.transcriptDisplay === "automatonReplies";
    const automatonReplyPending = props.automatonReplyPending ?? null;
    // The Happy Cloud account the chat runs on, which its model pill shows and moves.
    const cloudChatAccountStore = props.cloudChatAccountOf?.(conversation.conversationId);
    const cloudChatAccount = useSyncExternalStore(
        cloudChatAccountStore?.subscribe ?? cloudChatAccountSubscribeNoop,
        cloudChatAccountStore?.get ?? cloudChatAccountNoop,
        cloudChatAccountStore?.get ?? cloudChatAccountNoop,
    );
    // Whether this conversation's agent works on this very computer: the computer
    // its compute names is the one this desktop joined to the server.
    const thisComputerStore = use(ThisComputerContext);
    const thisComputer = useSyncExternalStore(
        thisComputerStore?.subscribe ?? thisComputerSubscribeNoop,
        thisComputerStore?.get ?? thisComputerNoop,
        thisComputerStore?.get ?? thisComputerNoop,
    );
    const thisComputerId = happyAgentThisComputerIdOf(thisComputer.state);
    const computeHere =
        conversation.compute?.kind === "computer" &&
        thisComputerId !== undefined &&
        conversation.compute.computerId === thisComputerId
            ? conversation.compute
            : undefined;
    const genUiMachine = useGenUiMachine();
    // The chat's forms as the tray holds them, so a call's record follows its form's events.
    const formRequestsSnapshot = useSyncExternalStore(
        genUiMachine.formRequests?.subscribe ?? formRequestsSubscribeNoop,
        genUiMachine.formRequests?.get ?? formRequestsSnapshotNoop,
        genUiMachine.formRequests?.get ?? formRequestsSnapshotNoop,
    );
    const linkPreviews = useLinkPreviews();
    // The one subscription the transcript's references read through: every
    // reference row fans out from this snapshot rather than subscribing itself.
    const titlesStore = props.artifacts?.titles() ?? artifactTitlesStoreNoop;
    const titles = useSyncExternalStore(titlesStore.subscribe, titlesStore.get, titlesStore.get);
    /* The people a transcript mentions, read once per connection; a new name is
       a new snapshot, so the rows naming that person re-render and re-size. */
    const peopleStore = props.artifacts?.people();
    useSyncExternalStore(
        peopleStore?.subscribe ?? peopleSubscribeNoop,
        peopleStore?.get ?? peopleNoop,
        peopleStore?.get ?? peopleNoop,
    );
    // Who else is writing here now; the reader's own draft is told to them.
    const typingStore = props.readOnly
        ? undefined
        : workspace.typing(conversation.conversationId as HappyAgentSessionId);
    const typing = useSyncExternalStore(
        typingStore?.subscribe ?? PINS_SUBSCRIBE_NONE,
        typingStore?.get ?? typingNone,
        typingStore?.get ?? typingNone,
    );
    const typingLine =
        typing.typists.length === 0
            ? undefined
            : typingSentence(
                  typing.typists,
                  undefined,
                  (userId) => peopleStore?.person(userId),
                  (userId) => {
                      const name = peopleStore?.get().get(userId);
                      if (name === undefined) peopleStore?.userNameRequest(userId);
                      return name;
                  },
              );
    /* The agents a transcript names that the list does not hold, such as an
       archived subtask, read by id; a title read is a new snapshot. */
    const agentTitlesStore = workspace.agentTitles();
    useSyncExternalStore(agentTitlesStore.subscribe, agentTitlesStore.get, agentTitlesStore.get);
    // The artifacts the transcript shows inline, read through one subscription
    // the way its titles are.
    const inlineStore = props.artifacts?.inline() ?? inlineArtifactsStoreNoop;
    const inlineArtifacts = useSyncExternalStore(
        inlineStore.subscribe,
        inlineStore.get,
        inlineStore.get,
    );
    // A session that is still being read is not a reason to unmount this
    // surface: the composer is already live, the header already carries the
    // title the list knew, and the transcript fills in underneath. Only a
    // session that failed replaces it.
    if (conversation.session.type === "error")
        return (
            <EmptyState
                {...(props.unavailable === undefined
                    ? {
                          action: {
                              label: t().common.action.retry,
                              icon: "arrow-right" as const,
                              onClick: () => {
                                  if (props.happyAgentOnline()) workspace.conversationRetry();
                              },
                          },
                      }
                    : {})}
                description={conversation.session.error.message}
                icon="shield"
                size="panel"
                title={t().app.view.sessionUnavailable}
            />
        );
    const swallow = (operation: Promise<unknown>) => void operation.catch(() => undefined);
    // Whether a chat this reader may not write into is closed rather than merely
    // held. A chat whose runner owns it is not somewhere to leave a draft: the
    // agent is having this conversation and the reader is reading it, so the
    // composer locks instead of collecting a message with nowhere to go.
    //
    // The Happy Agent being unreachable is deliberately not this: that is a wait, the
    // draft survives it, and the sidebar footer names it. Only an unusable
    // destination locks the box.
    const sendRefusal = props.unavailable;
    /*
     * Whether the reader may choose how this conversation runs. The model,
     * reasoning, access mode, and speed all describe the message about to be
     * sent, so a chat that takes no message offers no choice about one: a
     * subagent's settings belong to the runner that started it, and a checkout
     * that has gone away has nothing to apply them to. The controls stay
     * visible and keep showing what the session actually runs, which is what a
     * reader looking at someone else's chat came to find out.
     */
    const modelsNotConfigured =
        conversation.menus?.modelOptions.length === 0 &&
        conversation.menus.currentAccount !== "hidden";
    const composerDisabled = props.readOnly || modelsNotConfigured;
    const configurable = !composerDisabled && sendRefusal === undefined;
    const openImage = conversation.openImage;
    /* The model pill and a failure card's switch read one set of props, so the
       card offers the accounts, models, and usage the pill does, live. */
    const modelControl = conversation.menus
        ? happyAgentComposerModelControlProps(conversation.menus, {
              usageWatch: props.modelUsageWatch,
              ...(modelUses === undefined ? {} : { uses: modelUses }),
              cloudAccount: composerCloudAccountOf(
                  cloudChatAccount,
                  cloudChatAccountStore,
                  props.cloudProviders,
                  conversation.menus.currentProviderId,
                  () => props.happyAgentOnline() && configurable && !conversation.modelLocked,
              ),
              sessionId: conversation.conversationId as HappyAgentSessionId,
              ...(props.chiefOfStaffName === undefined
                  ? {}
                  : { chiefOfStaffName: props.chiefOfStaffName }),
              onChiefOfStaffAsk: (request) => workspace.chiefOfStaffDraftAppend(request),
              ...(accountsManage ? { onAccountsManage: accountsManage } : {}),
              disabled: !configurable || conversation.modelLocked,
              onEffortChange: (effort?: HappyAgentThinkingLevel) => {
                  if (props.happyAgentOnline()) workspace.sessionEffortUpdate(effort);
              },
              onModelChange: (selection: HappyAgentModelSelection) => {
                  if (props.happyAgentOnline()) workspace.sessionModelUpdate(selection);
              },
          })
        : undefined;
    const spaceOpen = use(SpaceOpenContext)?.openInChat;
    const references = messageReferencesCreate({
        onSpaceOpen: spaceOpen,
        ...(genUiMachine.happyLinkOpen ? { onMessageLinkOpen: genUiMachine.happyLinkOpen } : {}),
        instanceId: props.instanceId,
        webOrigin: props.webOrigin,
        titles,
        titlesStore,
        ...(peopleStore ? { people: peopleStore } : {}),
        agentTitles: agentTitlesStore,
        onAgentNoAccess: () => workspace.agentNoAccessShow(),
        entities: props.referenceEntities,
        subagents: conversation.subagents,
        onGroupOpen: (groupId, agentId) => {
            if (props.happyAgentOnline()) props.onReferenceGroupOpen(groupId, agentId);
        },
        ...(props.referenceSurfaces
            ? {
                  surfaces: {
                      names: props.referenceSurfaces.names,
                      open: (surfaceId: HappyAgentSurfaceId) => {
                          if (props.happyAgentOnline()) props.referenceSurfaces?.open(surfaceId);
                      },
                  },
              }
            : {}),
        ...(props.referenceHandbook ? { handbook: props.referenceHandbook } : {}),
        ...(props.onPersonOpen ? { onUserOpen: props.onPersonOpen } : {}),
        ...(props.artifacts
            ? {
                  // A reference opens beside the conversation, the way a file
                  // the transcript names does, rather than leaving it.
                  onArtifactOpen: (artifactId: HappyAgentArtifactId, version?: number) => {
                      if (props.onArtifactBeside) props.onArtifactBeside(artifactId, version);
                      else
                          artifactBesideOpen({
                              artifacts: props.artifacts!,
                              panel: workspace.panel,
                              artifactId,
                              ...(version === undefined ? {} : { version }),
                          });
                  },
              }
            : {}),
    });
    const inlinePages = conversationInlinePagesCreate({
        spaceOpen,
        artifacts: inlineArtifacts,
        store: inlineStore,
        artifactOpen: (artifactId, version) =>
            props.onArtifactBeside
                ? props.onArtifactBeside(artifactId, version)
                : props.artifacts
                  ? artifactBesideOpen({
                        artifacts: props.artifacts,
                        panel: workspace.panel,
                        artifactId,
                        ...(version === undefined ? {} : { version }),
                    })
                  : workspace.panel.artifactViewOpen(artifactId, version),
        pageOpen: (url) => workspace.panel.browserAdd(url),
    });
    return (
        <ConversationFileActionsContext value={conversationFileActions(workspace)}>
            <ConversationView
                {...linkPreviews}
                references={references}
                {...(props.onPersonOpen ? { onPersonOpen: props.onPersonOpen } : {})}
                {...(widgets ? { widgets } : {})}
                genUi={conversationGenUiHostCreate({
                    workspace,
                    conversationId: conversation.conversationId,
                    writable:
                        !props.readOnly &&
                        props.writeRefusal === undefined &&
                        props.restarting !== true,
                    online: props.happyAgentOnline,
                    linkOpen: (url) => props.onLinkOpen(url, props.linkOpenDefault),
                    ...(genUiMachine.happyLinkOpen
                        ? { happyLinkOpen: genUiMachine.happyLinkOpen }
                        : {}),
                    ...(genUiMachine.settingsLinks
                        ? { settingsLinks: genUiMachine.settingsLinks }
                        : {}),
                    ...(genUiMachine.pluginOpen ? { pluginOpen: genUiMachine.pluginOpen } : {}),
                    ...("plugins" in genUiMachine && genUiMachine.plugins
                        ? { plugins: genUiMachine.plugins }
                        : {}),
                    ...("results" in genUiMachine && typeof genUiMachine.results === "function"
                        ? { results: genUiMachine.results }
                        : {}),
                    ...(genUiMachine.inlineCards && genUiMachine.clusterSecrets
                        ? { clusterSecrets: genUiMachine.clusterSecrets }
                        : {}),
                    ...("computeApprovals" in genUiMachine && genUiMachine.computeApprovals
                        ? { computeApprovals: genUiMachine.computeApprovals }
                        : {}),
                    ...(genUiMachine.teamComputers
                        ? { teamComputers: genUiMachine.teamComputers }
                        : {}),
                    ...(genUiMachine.formRequests
                        ? {
                              formRequests: {
                                  formOf: (formId) => formRequestsSnapshot.forms.get(formId),
                              },
                          }
                        : {}),
                    // An automaton's root agent asks through its forms on any server.
                    ...((forms) => (forms ? { forms } : {}))(
                        conversation.transcriptDisplay === "automatonReplies"
                            ? "automatonForms" in genUiMachine
                                ? genUiMachine.automatonForms
                                : undefined
                            : "forms" in genUiMachine
                              ? genUiMachine.forms
                              : undefined,
                    ),
                })}
                inlinePages={inlinePages}
                emptyContent={props.emptyContent}
                agentAuthor={conversation.agentAuthor ?? agentAuthor}
                // An automaton's replies read as bubbles, a paragraph to each.
                {...(conversation.transcriptDisplay === "automatonReplies"
                    ? { agentMessages: "bubbles" as const }
                    : {})}
                dock={
                    <HappyAgentComposerDock
                        attachmentCompressions={props.workspace.attachmentCompressions}
                        composer={conversation.composer}
                        composerAboveControl={
                            <>
                                {genUiMachine.formRequests ? (
                                    <HappyAgentFormTray
                                        agentId={conversation.conversationId}
                                        now={props.now}
                                        store={genUiMachine.formRequests}
                                    />
                                ) : null}
                                {delivery && (
                                    <Banner
                                        tone={delivery.status === "failed" ? "warning" : "neutral"}
                                        {...(props.unavailable === undefined && !props.readOnly
                                            ? {
                                                  action: {
                                                      label: t().common.action.retry,
                                                      onClick: () =>
                                                          workspace.deliveryAction?.(
                                                              delivery.id,
                                                              "retry",
                                                          ),
                                                  },
                                              }
                                            : {})}
                                    >
                                        {delivery.kind === "task"
                                            ? delivery.status === "failed"
                                                ? t().app.view.taskCreateFailed
                                                : t().app.view.taskConfirmWaiting
                                            : delivery.status === "failed"
                                              ? t().app.view.messageRefused
                                              : t().app.view.deliveryWaiting}
                                        {delivery.kind === "message" &&
                                            delivery.status === "failed" &&
                                            !props.readOnly && (
                                                <Button
                                                    size="small"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        workspace.deliveryAction?.(
                                                            delivery.id,
                                                            "discard",
                                                        )
                                                    }
                                                >
                                                    {t().app.view.discardMessage}
                                                </Button>
                                            )}
                                    </Banner>
                                )}
                            </>
                        }
                        disabled={composerDisabled}
                        {...(!props.readOnly && modelsNotConfigured
                            ? { disabledNote: modelsNotConfiguredNote() }
                            : {})}
                        submitDisabled={
                            sendRefusal !== undefined ||
                            props.restarting === true ||
                            props.composerOverride?.submitDisabled === true
                        }
                        // Connection state is said in one plain line above the input,
                        // and only while the input is open. A locked chat says why on
                        // that line too, never in the placeholder: an empty input is
                        // not where a reason is read.
                        notice={[
                            ...(props.composerNotice ?? []),
                            ...(props.readOnly && props.readOnlyReason !== undefined
                                ? [props.readOnlyReason]
                                : []),
                            ...(!composerDisabled
                                ? props.restarting === true
                                    ? agentRestartingNotice()
                                    : props.unavailable !== undefined
                                      ? agentOfflineNotice()
                                      : []
                                : []),
                        ]}
                        composerFocusOnType={!composerDisabled && props.focusOnType}
                        // The open conversation is what this composer writes into, so moving
                        // to another one — or landing in the one a new workspace was made
                        // with — puts the caret in the draft. A locked chat has no draft to
                        // put it in, and only the composer claiming stray typing takes it,
                        // so the dock over an expanded panel cannot steal it.
                        {...(!composerDisabled && props.focusOnType
                            ? { composerFocusKey: conversation.conversationId }
                            : {})}
                        composerPlaceholder={
                            props.composerOverride
                                ? props.composerOverride.placeholder
                                : props.readOnly
                                  ? composerPlaceholder(props.groupName)
                                  : // The tab already names the chat.
                                    composerPlaceholder(undefined)
                        }
                        // An automaton's chat is one line that grows: its model is chosen
                        // on its card, so the chat has no pickers or meters of its own.
                        // A New Tab writing to people has no model either: its footer
                        // names where the message goes.
                        {...(props.composerOverride
                            ? { composerFooterControl: props.composerOverride.footer }
                            : conversation.transcriptDisplay === "automatonReplies"
                              ? { composerDensity: "compact" as const }
                              : {
                                    composerControls: (
                                        <>
                                            {modelControl ? (
                                                <ComposerModelControl {...modelControl} />
                                            ) : null}
                                        </>
                                    ),
                                    composerFooterControl: sessionFooterBar(
                                        workspace,
                                        conversation.menus,
                                        !configurable,
                                        props.happyAgentOnline,
                                        conversation.contextGauge,
                                        computeHere === undefined
                                            ? undefined
                                            : computeHere.label === undefined
                                              ? {}
                                              : { name: computeHere.label },
                                    ),
                                })}
                        onAbort={
                            // An automaton is never stopped from its chat.
                            props.canAbort && !automatonChat
                                ? () => {
                                      if (props.happyAgentOnline()) swallow(workspace.runAbort());
                                  }
                                : undefined
                        }
                        onSubagentsAbort={
                            props.canAbort && !automatonChat
                                ? () => {
                                      if (props.happyAgentOnline())
                                          swallow(workspace.subagentsAbort());
                                  }
                                : undefined
                        }
                        onCommandInvoke={
                            props.composerOverride === undefined &&
                            !modelsNotConfigured &&
                            props.unavailable === undefined
                                ? (commandId) => {
                                      if (props.happyAgentOnline())
                                          workspace.composerCommandInvoke(commandId);
                                  }
                                : undefined
                        }
                        onComposerAttachmentRemove={(attachmentId) =>
                            workspace.composerAttachmentRemove(attachmentId)
                        }
                        onComposerQuoteAdd={(quote) => workspace.composerQuoteAdd(quote)}
                        onComposerQuoteCommentUpdate={(quoteId, comment) =>
                            workspace.composerQuoteCommentUpdate(quoteId, comment)
                        }
                        onComposerAttachmentsSelect={(files, origin) =>
                            workspace.composerAttachmentsAdd(files, origin)
                        }
                        onComposerFocusChange={(focused) =>
                            workspace.composerFocusUpdate(
                                conversation.composer.get().scopeId,
                                focused,
                            )
                        }
                        onComposerSend={() => {
                            if (props.composerOverride) {
                                if (props.happyAgentOnline())
                                    props.composerOverride.onSend(conversation.composer.get().text);
                                return;
                            }
                            if (!modelsNotConfigured && props.happyAgentOnline()) {
                                modelUseRecord(
                                    props.modelUses,
                                    conversation.menus,
                                    conversation.composer,
                                );
                                workspace.composerTextSubmit();
                                typingStore?.typingUpdate(false);
                                props.onAutomatonSend?.();
                            }
                        }}
                        onComposerValueChange={(value) => {
                            workspace.composerTextUpdate(
                                conversation.composer.get().scopeId,
                                value,
                            );
                            typingStore?.typingUpdate(value.trim().length > 0);
                        }}
                        {...(typingLine === undefined ? {} : { typing: typingLine })}
                        // Its agent is always at work; the composer always offers Send.
                        running={!automatonChat && conversation.running}
                        subagentsRunning={!automatonChat && conversation.subagentsRunning}
                    />
                }
                conversationId={conversation.conversationId}
                entries={conversation.entries}
                messageArrivals={conversation.arrivals}
                steeringSendId={conversation.steeringSendId}
                errorAssistance={conversation.errorAssistance}
                errorAssistanceUnavailable={props.unavailable}
                onErrorAssistanceRequest={(entryId) => {
                    if (props.happyAgentOnline()) workspace.errorAssistanceRequest(entryId);
                }}
                {...((report) =>
                    report === undefined
                        ? {}
                        : {
                              onInvalidMessageReport: (
                                  messageId: string,
                                  errors: readonly string[],
                              ) => report(conversation.conversationId, messageId, errors),
                          })(props.onInvalidMessageReport)}
                /* A chat that takes no message cannot be continued from its failure
               either, so a read-only one offers only a new chat. */
                failureActions={{
                    ...(props.readOnly
                        ? {}
                        : {
                              onRetry: (entryId: string) => {
                                  if (props.happyAgentOnline())
                                      swallow(workspace.failureRetry(entryId));
                              },
                              onSwitch: (entryId: string, target: ConversationSwitchTarget) => {
                                  if (props.happyAgentOnline())
                                      swallow(
                                          workspace.failureSwitch(entryId, {
                                              providerId: target.providerId,
                                              modelId: target.modelId,
                                          }),
                                      );
                              },
                          }),
                    /* Billing opens where this person has it, for a team whose
                       Happy credits ran out. */
                    ...(genUiMachine.settingsLinks?.has(GEN_UI_BILLING_SETTINGS_PAGE)
                        ? {
                              onBilling: () =>
                                  genUiSettingsPageOpen(
                                      GEN_UI_BILLING_SETTINGS_PAGE,
                                      genUiMachine.settingsLinks,
                                  ),
                          }
                        : {}),
                    ...(props.onNewChat === undefined
                        ? {}
                        : {
                              onNewChat: (entryId: string) => {
                                  workspace.failureNewChat(entryId);
                                  props.onNewChat!();
                              },
                          }),
                }}
                /* A daemon before protocol 32 accepts only the targets it stored
               with the failure, which are no longer read, so it offers Retry. */
                {...(modelControl && conversation.failureSwitchSupported
                    ? { failureSwitch: modelControl }
                    : {})}
                {...(conversation.retrying === undefined || automatonChat
                    ? {}
                    : { retrying: conversation.retrying })}
                loading={!conversation.ready}
                {...(props.notice === undefined ? {} : { notice: props.notice })}
                scrollPosition={conversation.scrollPosition}
                {...(conversation.revealKey === undefined
                    ? {}
                    : { revealKey: conversation.revealKey })}
                {...(conversation.revealEntryKey === undefined
                    ? {}
                    : { revealEntryKey: conversation.revealEntryKey })}
                {...(conversation.reactions
                    ? {
                          onReactionSet: (
                              entry: ConversationMessageEntry,
                              emoji: string,
                              on: boolean,
                          ) =>
                              workspace.messageReactionSet(
                                  conversation.conversationId as HappyAgentSessionId,
                                  entry.messageId ?? entry.message.id,
                                  emoji,
                                  on,
                              ),
                      }
                    : {})}
                {...(receiptsStore
                    ? {
                          receipts: conversationReceiptsOf(receiptsStore, receipts, (userId) => {
                              const name = peopleStore?.get().get(userId);
                              // Read once it is asked for; the hover says it when it arrives.
                              if (name === undefined) peopleStore?.userNameRequest(userId);
                              return name;
                          }),
                      }
                    : {})}
                {...(pinsStore
                    ? {
                          pinnedMessageIds: pins.pinned,
                          onPinSet: (entry: ConversationMessageEntry, pinned: boolean) => {
                              const messageId = entry.messageId ?? entry.message.id;
                              if (pinned) pinsStore.messagePin(messageId);
                              else pinsStore.messageUnpin(messageId);
                          },
                      }
                    : {})}
                {...(conversation.messageLinks
                    ? {
                          onMessageLinkCopy: (entry: ConversationMessageEntry) => {
                              void navigator.clipboard?.writeText(
                                  happyMessageLinkFormat({
                                      kind: "agent",
                                      agentId: conversation.conversationId,
                                      messageId: entry.messageId ?? entry.message.id,
                                  }),
                              );
                          },
                      }
                    : {})}
                onScrollPositionChange={(position) => {
                    workspace.conversationScrollUpdate(
                        conversation.conversationId as HappyAgentSessionId,
                        position,
                    );
                }}
                // Reaching the oldest loaded entry is the whole request for the page
                // before it. The transcript reports it whether the reader scrolled
                // there or a short history put them there on arrival — a long run
                // fills a whole page on its own, and the transcript it opens with
                // can be shorter than the pane it sits in.
                onStartReached={() => {
                    if (props.happyAgentOnline() && !conversation.transcriptComplete)
                        workspace.historyLoadMore();
                }}
                onFileOpen={(path, selection) => {
                    if (props.happyAgentOnline()) props.onFileOpen(path, selection);
                }}
                onFileLinkOpen={props.onFileLinkOpen}
                onLinkOpen={props.onLinkOpen}
                linkOpenDefault={props.linkOpenDefault}
                onImageOpen={(messageId, attachmentId) => {
                    if (!props.happyAgentOnline()) return;
                    workspace.imageOpen(messageId, attachmentId);
                }}
                onAttachmentOpen={(attachment) => {
                    conversationAttachmentOpen(workspace, props.happyAgentOnline(), attachment);
                }}
                onToolSelect={(entryId) => workspace.panel.previewOpen(entryId)}
                onToolMediaOpen={(entryId, tool, index) => {
                    const item =
                        tool.presentation?.type === "media"
                            ? tool.presentation.items[index]
                            : undefined;
                    if (item === undefined) return;
                    conversationToolMediaOpen(workspace, entryId, item, index);
                }}
                onDelegationSelect={(sessionId) =>
                    props.onChatSelect(props.groupId, sessionId as HappyAgentSessionId)
                }
                {...(props.writeRefusal === undefined && props.unavailable === undefined
                    ? {
                          onRequestAnswer: (
                              requestId: string,
                              answers: HappyAgentUserInputAnswerMap,
                          ) =>
                              props.happyAgentOnline()
                                  ? swallow(workspace.answerInput({ requestId, answers }))
                                  : undefined,
                      }
                    : {})}
                expandedTurnIds={conversation.expandedTurnIds}
                expandedMessageIds={conversation.expandedMessageIds}
                onMessageExpandedChange={(messageId, expanded) =>
                    workspace.messageExpandedSet(messageId, expanded)
                }
                onTraceToggle={(turnId) => workspace.turnTraceToggle(turnId)}
                onTracesSeen={(viewer, turnIds) => workspace.turnTracesSeen(viewer, turnIds)}
                onEntriesSeen={(viewer, entryIds) =>
                    workspace.conversationEntriesSeen(viewer, entryIds)
                }
                overlay={
                    openImage ? (
                        <ConversationMediaLightbox
                            media={openImage}
                            onClose={() => workspace.imageClose()}
                            onCopy={imageCopy}
                            onDownload={() =>
                                fileDownload(openImage.name, { type: "url", url: openImage.url })
                            }
                            onNext={() => workspace.imageNext()}
                            onPrevious={() => workspace.imagePrevious()}
                        />
                    ) : undefined
                }
                requestSubmissions={conversation.requestSubmissions}
                requestSelections={conversation.requestSelections}
                onRequestSelectionChange={(requestId, answers) =>
                    workspace.requestSelectionUpdate(requestId, answers)
                }
                activityTreatment="focused"
                motion="calm-typed"
                {...(automatonChat
                    ? // An automaton's agent never stops, so its line says only
                      // that a person's message waits for its reply.
                      {
                          running: automatonReplyPending !== null,
                          delegatedAgents: 0,
                          ...(automatonReplyPending === null
                              ? {}
                              : {
                                    elapsedMs: Math.max(0, props.now - automatonReplyPending.since),
                                }),
                          workingPhase: "thinking" as const,
                      }
                    : {
                          running: conversation.running,
                          delegatedAgents:
                              conversation.subagents.filter(happyAgentSubagentActive).length,
                          delegatedElapsedMs: happyAgentDelegatedElapsedMs(conversation, props.now),
                          elapsedMs: happyAgentTurnElapsedMs(conversation, props.now),
                          workingPhase: conversation.workingPhase,
                          workingLabel: conversation.workingLabel,
                          workingWait: happyAgentWaitStatus(conversation, props.now),
                      })}
                now={props.now}
                viewerId={props.viewerId}
            />
        </ConversationFileActionsContext>
    );
}

/**
 * The scheduled wait the footer counts down, paired with the surface clock it
 * is measured against. The daemon's own label states an absolute deadline that
 * stops being useful the moment it is written; handing the status line both
 * ends and a ticking `now` is what turns it into something that keeps changing
 * while the reader watches it.
 */
function happyAgentWaitStatus(
    conversation: { readonly running: boolean; readonly workingWait?: HappyAgentWorkingWait },
    now: number,
): AgentWaitStatus | undefined {
    if (!conversation.running || conversation.workingWait === undefined) return undefined;
    return { ...conversation.workingWait, now };
}

/**
 * Live elapsed for the open turn, counted from when the user sent the request
 * (before the first token). Prefers the store's request-send clock; falls back
 * to the last user message's createdAt when a reconnect leaves that unset.
 */
function happyAgentTurnElapsedMs(
    conversation: {
        readonly running: boolean;
        readonly runStartedAt?: number;
        readonly turnElapsedMs?: number;
        readonly entries: readonly ConversationEntry[];
    },
    now: number,
): number | undefined {
    if (!conversation.running) return conversation.turnElapsedMs;
    if (conversation.runStartedAt !== undefined)
        return Math.max(0, now - conversation.runStartedAt);
    let earliestSentAt: number | undefined;
    for (let index = conversation.entries.length - 1; index >= 0; index -= 1) {
        const entry = conversation.entries[index];
        if (entry?.kind === "turnStatus" && entry.status !== "steered") break;
        if (entry?.kind !== "message") continue;
        if (!happyAgentHumanMessageAuthor(entry.message.sender)) continue;
        const sentAt = Date.parse(entry.message.createdAt);
        if (Number.isFinite(sentAt)) earliestSentAt = sentAt;
    }
    return earliestSentAt === undefined ? undefined : Math.max(0, now - earliestSentAt);
}

/**
 * The right panel's header band and its two stacked regions. The upper one is
 * the addressed project/worktree's live changed-file list; the lower one is the
 * terminal section. The divider between them is the user's, so a shell can take
 * most of the column or none of it.
 *
 * Only the tab strip re-renders from this component's subscription; a terminal's
 * own output lands in `HappyAgentTerminalTab`, which subscribes to that terminal alone,
 * so a busy shell never re-renders its neighbours or the tab bar above it.
 *
 * The band is empty and still earns its place: it puts this column's tabs on the
 * same line as the session tabs beside them instead of a header's height higher,
 * and in the desktop window it gives that edge a lane to drag the window by.
 */
/**
 * The dialogs that belong to the window rather than to a screen: naming a row,
 * and Create. Both are reached from chrome that is on every route — the cog on a
 * sidebar row, the Create row above it — so they are mounted once beside the
 * screen instead of inside one of them, and they answer the same way wherever
 * the reader happens to be. Being outside the screen is also what keeps a task
 * being written alive while the surface behind it changes.
 *
 * One subscription serves both: this is a single window-level adapter onto one
 * materialized store, so the routes that render no workspace surface still see
 * a draft change as it is typed.
 */
function HappyAgentWindowDialogs(props: {
    projects: readonly HappyAgentProjectGroup[];
    happyAgentOnline: () => boolean;
    onTaskOpen: (task: HappyAgentTask) => void;
    unavailable?: string;
    workspace: HappyAgentWorkspaceStore;
}) {
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    return (
        <>
            {happyAgentNamingDialog(
                workspace.rename,
                workspace.projectArchive,
                workspace.projectSettings,
                props.projects,
                props.workspace,
                props.happyAgentOnline,
                props.unavailable,
            )}
            {happyAgentGroupArchiveDialog(
                workspace.groupArchive,
                props.workspace,
                props.happyAgentOnline,
                props.unavailable,
            )}
            {happyAgentBotSettingsDialog(
                workspace.botSettings,
                workspace.list.bots,
                props.workspace,
                props.happyAgentOnline,
                props.unavailable,
            )}
            {workspace.projectClone ? (
                <HappyAgentProjectCloneDialog
                    repository={workspace.projectClone.repository}
                    submitting={workspace.projectClone.submitting}
                    onClose={() => props.workspace.projectCloneCancel()}
                    onRepositoryChange={(value) => props.workspace.projectRepositoryUpdate(value)}
                    onSubmit={() => props.workspace.projectCloneSubmit()}
                    {...(workspace.projectClone.error === undefined
                        ? {}
                        : { error: workspace.projectClone.error })}
                    {...(props.unavailable === undefined
                        ? {}
                        : { submitDisabledReason: props.unavailable })}
                />
            ) : null}
            {workspace.taskBrowseOpen
                ? happyAgentTaskBrowseDialog(
                      workspace.list,
                      props.workspace,
                      props.onTaskOpen,
                      props.happyAgentOnline,
                      props.unavailable,
                  )
                : null}
        </>
    );
}

/**
 * Every active task on the machine, to join or to open. A joined task offers
 * Open instead, and a join waiting on the host spins on its own button; the
 * list itself is the host's, so a task joined from another window turns into
 * Open here on its own.
 */
function happyAgentTaskBrowseDialog(
    list: HappyAgentWorkspaceSnapshot["list"],
    store: HappyAgentWorkspaceStore,
    onTaskOpen: (task: HappyAgentTask) => void,
    happyAgentOnline: () => boolean,
    unavailable?: string,
): ReactNode {
    const joined = new Set(list.tasks.map((task) => task.id));
    const joinFailure = list.taskDirectory
        .map((task) => ({ task, failure: list.taskFailures.get(task.id) }))
        .find((entry) => entry.failure?.action === "join");
    return (
        <HappyAgentTaskBrowseDialog
            onClose={() => store.taskBrowseClose()}
            onJoin={(id) => {
                if (happyAgentOnline())
                    void store.taskJoin(id as HappyAgentTaskId).catch(() => undefined);
            }}
            onOpen={(id) => {
                const task = list.tasks.find((entry) => entry.id === id);
                if (task) onTaskOpen(task);
            }}
            tasks={list.taskDirectory.map((task) => ({
                id: task.id,
                name: task.name,
                joined: joined.has(task.id),
                ...(list.tasksJoining.has(task.id) ? { joining: true } : {}),
                // A standalone machine's tasks are all the reader's own, so
                // they are listed without anybody's face or name.
                ...(task.owner === null
                    ? {}
                    : {
                          owner: {
                              ...(task.owner.name === undefined ? {} : { name: task.owner.name }),
                              placeholderSeed: task.owner.userId ?? task.id,
                              ...(task.owner.avatar === undefined
                                  ? {}
                                  : { imageUrl: task.owner.avatar.url }),
                              ...(task.ownerLeftAt === null ? {} : { left: true }),
                          },
                      }),
            }))}
            {...(joinFailure?.failure
                ? { error: `“${joinFailure.task.name}”: ${joinFailure.failure.error.message}` }
                : {})}
            {...(unavailable === undefined ? {} : { joinDisabledReason: unavailable })}
        />
    );
}

/**
 * Cmd-W over an empty main pane stops at a confirmation. The dialog names the
 * exact group the store resolved, and the keystroke itself never archives it.
 */
function happyAgentGroupArchiveDialog(
    archive: HappyAgentWorkspaceSnapshot["groupArchive"],
    store: HappyAgentWorkspaceStore,
    happyAgentOnline: () => boolean,
    unavailable?: string,
): ReactNode {
    if (!archive) return null;
    const words = t().app.archiveDialog;
    const kind = archive.kind === "worktree" ? "workspace" : "project";
    return (
        <ModalOverlay
            {...(archive.submitting ? {} : { onDismiss: () => store.groupArchiveCancel() })}
        >
            <Modal
                footer={
                    <>
                        <Button
                            disabled={archive.submitting}
                            onClick={() => store.groupArchiveCancel()}
                            variant="ghost"
                        >
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            disabled={unavailable !== undefined}
                            loading={archive.submitting}
                            onClick={() => {
                                if (happyAgentOnline())
                                    void store.groupArchiveSubmit().catch(() => undefined);
                            }}
                            variant="danger"
                        >
                            {words.archive({ kind })}
                        </Button>
                    </>
                }
                icon="archive"
                {...(archive.submitting ? {} : { onClose: () => store.groupArchiveCancel() })}
                size="small"
                title={words.title({ name: archive.name })}
                tone="danger"
            >
                {archive.error ? (
                    <Banner tone="danger" title={words.failed({ kind })}>
                        {archive.error}
                    </Banner>
                ) : null}
                <p>
                    {archive.kind === "worktree"
                        ? words.workspaceDescription
                        : words.projectDescription}
                </p>
            </Modal>
        </ModalOverlay>
    );
}

/**
 * A Happy Cloud personal bot's settings, while the reader has them open. The
 * face is the bot's row's own, which wears a newly chosen picture at once.
 */
function happyAgentBotSettingsDialog(
    settings: HappyAgentWorkspaceSnapshot["botSettings"],
    bots: readonly HappyAgentBot[],
    store: HappyAgentWorkspaceStore,
    happyAgentOnline: () => boolean,
    unavailable?: string,
): ReactNode {
    if (!settings) return null;
    const bot = bots.find((candidate) => candidate.id === settings.botId);
    return (
        <HappyAgentBotSettingsDialog
            instructions={settings.instructions}
            instructionsBytes={new TextEncoder().encode(settings.instructions).byteLength}
            instructionsMaximumBytes={HAPPY_AGENT_BOT_INSTRUCTIONS_MAX_BYTES}
            name={bot?.name ?? settings.name}
            nameDraft={settings.name}
            onAvatarChoose={(file) => {
                if (happyAgentOnline()) void store.botSettingsAvatarChoose(file);
            }}
            onAvatarRemove={() => {
                if (happyAgentOnline()) store.botAvatarRemove(settings.botId);
            }}
            onClose={() => store.botSettingsCancel()}
            onInstructionsChange={(value) => store.botSettingsInstructionsUpdate(value)}
            onNameChange={(value) => store.botSettingsNameUpdate(value)}
            onSubmit={() => {
                if (happyAgentOnline()) void store.botSettingsSubmit();
            }}
            submitting={settings.submitting}
            {...(bot ? botFace(bot) : { placeholderSeed: settings.botId })}
            {...(settings.error === undefined ? {} : { error: settings.error })}
            {...(unavailable === undefined ? {} : { submitDisabledReason: unavailable })}
        />
    );
}

/**
 * Where a row is named. A project opens its settings dialog rather than a bare
 * field: it has an identity and a checkout worth stating, and its name is the
 * one thing about it the daemon takes a new value for, so the name belongs
 * inside that surface. A worktree has nothing but its name, and gets the field.
 *
 * The project's settings are also where it ends: the archive lives in that same
 * dialog, so the confirmation, what it is waiting on, and why it failed are all
 * one projection of this store rather than a second surface over the first.
 */
function happyAgentNamingDialog(
    rename: HappyAgentWorkspaceSnapshot["rename"],
    archive: HappyAgentWorkspaceSnapshot["projectArchive"],
    compute: HappyAgentWorkspaceSnapshot["projectSettings"],
    projects: readonly HappyAgentProjectGroup[],
    store: HappyAgentWorkspaceStore,
    happyAgentOnline: () => boolean,
    unavailable?: string,
): ReactNode {
    if (!rename) return null;
    if (rename.kind !== "project")
        return (
            <ModalOverlay onDismiss={() => store.renameCancel()}>
                <Modal
                    footer={
                        <>
                            <Button onClick={() => store.renameCancel()} variant="ghost">
                                {t().common.action.cancel}
                            </Button>
                            <Button
                                disabled={rename.submitting || unavailable !== undefined}
                                onClick={() => {
                                    if (happyAgentOnline())
                                        void store.renameSubmit().catch(() => undefined);
                                }}
                                variant="primary"
                            >
                                {t().common.action.rename}
                            </Button>
                        </>
                    }
                    onClose={() => store.renameCancel()}
                    size="small"
                    title={t().app.view.renameNamed({ name: rename.currentName })}
                >
                    <TextField
                        disabled={rename.submitting}
                        fullWidth
                        label={t().common.word.name}
                        onSubmit={() => {
                            if (happyAgentOnline())
                                void store.renameSubmit().catch(() => undefined);
                        }}
                        onValueChange={(value) => store.renameDraftUpdate(value)}
                        value={rename.draft}
                    />
                </Modal>
            </ModalOverlay>
        );
    // The project may have been archived from another window while this was
    // open. The dialog stays up on what the rename itself carries — the reader
    // still has an edit in front of them, and dismissing it is what clears the
    // draft — and simply drops the section it can no longer state.
    const project = projects.find((candidate) => candidate.id === rename.projectId);
    // Only what this dialog's own project is doing: an archive confirmed on
    // another project — or one this dialog was opened over afterwards — is not
    // this reader's question.
    const archiving = archive?.projectId === rename.projectId ? archive : undefined;
    // The archive is shown whenever an intent for it exists, whether or not the
    // row is in the list this render happens to hold: an operation the reader
    // started is not a fact about the catalog, and dropping the block the moment
    // the row went would take the pending state, the button, and the reason a
    // failure gave with it. Only a project with nothing pending has to be listed
    // to be offered one.
    const archiveBlock =
        archiving || project
            ? {
                  archive: {
                      confirming: archiving !== undefined,
                      submitting: archiving?.submitting === true,
                      ...(archiving?.error !== undefined ? { error: archiving.error } : {}),
                  },
              }
            : {};
    // Only this dialog's own project again. The compute block is materialized
    // with the dialog and released with it, so a snapshot naming another project
    // can only be one this render has raced; dropping it is what stops one
    // project's setting — and the handler that would save it — from being shown
    // over another.
    const computeBlock =
        compute?.projectId === rename.projectId
            ? {
                  compute: {
                      status: compute.status,
                      mode: compute.mode,
                      image: compute.image,
                      ...(compute.current === undefined ? {} : { current: compute.current }),
                      submitting: compute.submitting,
                      ...(compute.error === undefined ? {} : { error: compute.error }),
                      ...(compute.readError === undefined ? {} : { readError: compute.readError }),
                  },
                  // What a new workspace starts with comes from the same read as
                  // the compute choice, so it is present exactly when that is.
                  setup: {
                      status: compute.status,
                      setupCommands: compute.setupCommands,
                      ...(compute.initialPrompt === undefined
                          ? {}
                          : { initialPrompt: compute.initialPrompt }),
                      initialPromptDraft: compute.initialPromptDraft,
                      submitting: compute.submitting,
                      ...(compute.error === undefined ? {} : { error: compute.error }),
                      ...(compute.readError === undefined ? {} : { readError: compute.readError }),
                  },
              }
            : {};
    return (
        <HappyAgentProjectSettingsDialog
            draft={rename.draft}
            {...(project?.avatar ? { imageUrl: project.avatar.url } : {})}
            {...(project ? { placeholderSeed: project.id } : {})}
            {...archiveBlock}
            {...computeBlock}
            {...(project
                ? {
                      contents: {
                          sessions:
                              project.conversations.length +
                              project.worktrees.reduce(
                                  (total, worktree) => total + worktree.conversations.length,
                                  0,
                              ),
                          worktrees: project.worktrees.length,
                      },
                      location: { displayPath: project.displayPath, path: project.path },
                  }
                : {})}
            // While an archive is pending, the name is the one the intent
            // captured and the store keeps current against the host: what the
            // reader is being asked to destroy has to be the entity that is
            // about to be destroyed, not whatever this dialog was opened on.
            name={archiving?.name ?? rename.currentName}
            onArchiveCancel={() => store.projectArchiveCancel()}
            onArchiveConfirm={() => {
                if (happyAgentOnline()) void store.projectArchiveSubmit().catch(() => undefined);
            }}
            onArchiveRequest={() => store.projectArchiveOpen(rename.projectId)}
            onClose={() => store.renameCancel()}
            onComputeImageChange={(value) => store.projectComputeImageUpdate(value)}
            onComputeModeChange={(mode) => store.projectComputeModeUpdate(mode)}
            onComputeSubmit={() => {
                if (happyAgentOnline()) void store.projectComputeSubmit().catch(() => undefined);
            }}
            onDraftChange={(value) => store.renameDraftUpdate(value)}
            onInitialPromptChange={(value) => store.projectInitialPromptUpdate(value)}
            onInitialPromptSubmit={() => {
                if (happyAgentOnline())
                    void store.projectInitialPromptSubmit().catch(() => undefined);
            }}
            // The commands live in the project's own happy.toml, so the offer is
            // to open that file where the project is, not to edit them here.
            {...(project
                ? { onSetupFileOpen: () => store.fileOpen(project.id, "happy.toml", "file") }
                : {})}
            onSubmit={() => {
                if (happyAgentOnline()) void store.renameSubmit().catch(() => undefined);
            }}
            submitting={rename.submitting}
            {...(unavailable === undefined ? {} : { submitDisabledReason: unavailable })}
        />
    );
}

/**
 * The band every other screen heads its content with — the workspace's own tab
 * strip — holding the one conversation being made. It is the same
 * `TabbedPane`, so the band's surface, hairline, height, and window drag are
 * the workspace's own rather than a header made to look like them.
 */
function CreationTabbedPane(props: { children: ReactNode; label: string }) {
    return (
        <TabbedPane
            activeId="create"
            onSelect={() => {}}
            size="medium"
            tabSizing="content"
            tabs={[{ id: "create", label: props.label, closable: false }]}
        >
            {props.children}
        </TabbedPane>
    );
}

/**
 * Where a bot is made: the conversation it is about to become, with nothing in
 * it yet. The body holds what is decided beforehand — the name and Create —
 * and the composer underneath is already the bot's own, standing where it
 * will stand once the bot exists, with the same model, access, and speed
 * pickers every composer carries and one sentence about what sending does
 * where the context meter will stand. Sending from it makes the bot and
 * says the first thing to it; Create makes the bot and carries the words into
 * the conversation as its draft, so making the bot moves nothing.
 *
 * The composer is the one the store materialized with the draft, addressed
 * through the draft's own actions rather than the workspace's shared ones: a
 * group left open behind this route may still hold a composer of its own, and
 * this one must never be mistaken for it.
 */
function HappyAgentCreateBotSurface(props: {
    happyAgentOnline: () => boolean;
    providerUsage?: HappyAgentProviderUsageStore;
    /** Which model configurations this client sends with, for the model picker's quick picks. */
    modelUses?: HappyAgentModelUsesStore;
    /** Each Happy Cloud provider's pool and accounts, for the model picker. */
    cloudUsage?: HappyAgentCloudUsageStore | undefined;
    /** Happy Cloud's providers, whose credentials name the picker's pool accounts. */
    cloudProviders?: HappyAgentCloudProvidersStore | undefined;
    unavailable?: string;
    workspace: HappyAgentWorkspaceStore;
}) {
    const accountsManage = use(AccountsManageContext);
    const snapshot = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const botCreate = snapshot.botCreate;
    const modelUsageWatch = useComposerModelUsageWatch(
        props.providerUsage,
        props.cloudUsage,
        props.cloudProviders,
    );
    const modelUses = useModelUses(props.modelUses);
    const linkPreviews = useLinkPreviews();
    if (!botCreate) return null;
    const store = props.workspace;
    const menus = botCreate.menus;
    return (
        <ConversationView
            {...linkPreviews}
            agentAuthor={agentAuthor}
            dock={
                <HappyAgentComposerDock
                    attachmentCompressions={props.workspace.attachmentCompressions}
                    composer={botCreate.composer}
                    // The composer stays live while the host makes the bot: what is
                    // typed meanwhile follows the reader into the conversation, and a
                    // composer that greyed out for the host's round trip would be the
                    // one thing on the screen that moved. The store refuses a second
                    // creation while one is under way.
                    composerFocusOnType
                    composerFocusKey={botCreate.composer.get().scopeId}
                    // The pickers an open conversation carries, over the draft the
                    // bot's conversation will start from.
                    composerControls={
                        menus ? (
                            <ComposerModelControl
                                {...happyAgentComposerModelControlProps(menus, {
                                    usageWatch: modelUsageWatch,
                                    ...(modelUses === undefined ? {} : { uses: modelUses }),
                                    ...chiefOfStaffNameProps(snapshot.list.chiefOfStaff),
                                    onChiefOfStaffAsk: (request) =>
                                        store.chiefOfStaffDraftAppend(request),
                                    ...(accountsManage ? { onAccountsManage: accountsManage } : {}),
                                    onEffortChange: (effort?: HappyAgentThinkingLevel) =>
                                        store.botCreateEffortUpdate(effort),
                                    onModelChange: (selection: HappyAgentModelSelection) =>
                                        store.botCreateModelUpdate(selection),
                                })}
                            />
                        ) : undefined
                    }
                    composerFooterControl={
                        <ComposerFooterBar
                            leading={
                                menus ? (
                                    <HappyAgentSessionControls
                                        fields={["permission", "tier"]}
                                        menuPlacement="above"
                                        variant="ghost"
                                        menus={menus}
                                        onEffortChange={(effort?: HappyAgentThinkingLevel) =>
                                            store.botCreateEffortUpdate(effort)
                                        }
                                        onModelChange={(selection: HappyAgentModelSelection) =>
                                            store.botCreateModelUpdate(selection)
                                        }
                                        onPermissionModeChange={(mode: HappyAgentPermissionMode) =>
                                            store.botCreatePermissionModeUpdate(mode)
                                        }
                                        onServiceTierChange={(tier?: HappyAgentServiceTier) =>
                                            store.botCreateServiceTierUpdate(tier)
                                        }
                                    />
                                ) : undefined
                            }
                            note={t().app.view.sendingAlsoCreatesTheBot}
                        />
                    }
                    composerPlaceholder={t().app.view.whatShouldItWorkOn}
                    submitDisabled={props.unavailable !== undefined}
                    onComposerAttachmentRemove={(attachmentId) =>
                        store.botCreateAttachmentRemove(attachmentId)
                    }
                    onComposerAttachmentsSelect={(files, origin) =>
                        store.botCreateAttachmentsAdd(files, origin)
                    }
                    onComposerFocusChange={(focused) => store.botCreateTaskFocusUpdate(focused)}
                    onComposerSend={() => {
                        if (!props.happyAgentOnline()) return;
                        modelUseRecord(props.modelUses, menus, botCreate.composer);
                        store.botCreateTaskSend();
                    }}
                    onComposerValueChange={(value) => store.botCreateTaskUpdate(value)}
                />
            }
            emptyContent={
                <HappyAgentCreateBotPage
                    {...(botCreate.error === undefined ? {} : { error: botCreate.error })}
                    name={botCreate.name}
                    // The name is a controlled field, so its new value has to
                    // reach React inside the event that produced it; left in
                    // the frame queue, React restores the old value and takes
                    // the caret to the end of it.
                    onNameChange={(name) =>
                        reactFrameInputUpdate(store, () => store.botCreateNameUpdate(name))
                    }
                    onSubmit={() => {
                        if (props.happyAgentOnline())
                            void store.botCreateSubmit().catch(() => undefined);
                    }}
                    submitting={botCreate.submitting}
                    {...(props.unavailable === undefined
                        ? {}
                        : { submitDisabledReason: props.unavailable })}
                />
            }
            entries={NO_ENTRIES}
        />
    );
}

/**
 * Where a task is made: the conversation it is about to become, with what a
 * task is in the body and the task's own composer under it. Sending is the one
 * way the task is made: it makes the task and says the first thing to it, and
 * the host names the task from that message. The composer is the draft's own,
 * for the reason the bot surface gives.
 */
function HappyAgentCreateTaskSurface(props: {
    /** Which draft the route addresses; the other purpose's is never shown here. */
    purpose: HappyAgentTaskCreatePurpose;
    happyAgentOnline: () => boolean;
    providerUsage?: HappyAgentProviderUsageStore;
    /** Which model configurations this client sends with, for the model picker's quick picks. */
    modelUses?: HappyAgentModelUsesStore;
    /** Each Happy Cloud provider's pool and accounts, for the model picker. */
    cloudUsage?: HappyAgentCloudUsageStore | undefined;
    /** Happy Cloud's providers, whose credentials name the picker's pool accounts. */
    cloudProviders?: HappyAgentCloudProvidersStore | undefined;
    unavailable?: string;
    workspace: HappyAgentWorkspaceStore;
}) {
    const accountsManage = use(AccountsManageContext);
    const snapshot = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const taskCreate = snapshot.taskCreate;
    const modelUsageWatch = useComposerModelUsageWatch(
        props.providerUsage,
        props.cloudUsage,
        props.cloudProviders,
    );
    const modelUses = useModelUses(props.modelUses);
    const linkPreviews = useLinkPreviews();
    if (!taskCreate || taskCreate.purpose !== props.purpose) return null;
    const store = props.workspace;
    const menus = taskCreate.menus;
    return (
        <ConversationView
            {...linkPreviews}
            agentAuthor={agentAuthor}
            dock={
                <HappyAgentComposerDock
                    attachmentCompressions={props.workspace.attachmentCompressions}
                    composer={taskCreate.composer}
                    composerFocusOnType
                    composerFocusKey={taskCreate.composer.get().scopeId}
                    composerControls={
                        menus ? (
                            <ComposerModelControl
                                {...happyAgentComposerModelControlProps(menus, {
                                    usageWatch: modelUsageWatch,
                                    ...(modelUses === undefined ? {} : { uses: modelUses }),
                                    ...chiefOfStaffNameProps(snapshot.list.chiefOfStaff),
                                    onChiefOfStaffAsk: (request) =>
                                        store.chiefOfStaffDraftAppend(request),
                                    ...(accountsManage ? { onAccountsManage: accountsManage } : {}),
                                    onEffortChange: (effort?: HappyAgentThinkingLevel) =>
                                        store.taskCreateEffortUpdate(effort),
                                    onModelChange: (selection: HappyAgentModelSelection) =>
                                        store.taskCreateModelUpdate(selection),
                                })}
                            />
                        ) : undefined
                    }
                    composerFooterControl={
                        <ComposerFooterBar
                            leading={
                                menus ? (
                                    <HappyAgentSessionControls
                                        fields={["permission", "tier"]}
                                        menuPlacement="above"
                                        variant="ghost"
                                        menus={menus}
                                        onEffortChange={(effort?: HappyAgentThinkingLevel) =>
                                            store.taskCreateEffortUpdate(effort)
                                        }
                                        onModelChange={(selection: HappyAgentModelSelection) =>
                                            store.taskCreateModelUpdate(selection)
                                        }
                                        onPermissionModeChange={(mode: HappyAgentPermissionMode) =>
                                            store.taskCreatePermissionModeUpdate(mode)
                                        }
                                        onServiceTierChange={(tier?: HappyAgentServiceTier) =>
                                            store.taskCreateServiceTierUpdate(tier)
                                        }
                                    />
                                ) : undefined
                            }
                            note={t().app.view.sendingCreatesTheTask}
                        />
                    }
                    composerPlaceholder={t().app.view.whatShouldItWorkOn}
                    submitDisabled={props.unavailable !== undefined}
                    // The Happy Agent's global skills, which the first message
                    // may run before the task's own agent exists.
                    onCommandInvoke={
                        props.unavailable === undefined
                            ? (commandId) => {
                                  if (props.happyAgentOnline())
                                      store.taskCreateCommandInvoke(commandId);
                              }
                            : undefined
                    }
                    onComposerAttachmentRemove={(attachmentId) =>
                        store.taskCreateAttachmentRemove(attachmentId)
                    }
                    onComposerAttachmentsSelect={(files, origin) =>
                        store.taskCreateAttachmentsAdd(files, origin)
                    }
                    onComposerFocusChange={(focused) => store.taskCreateMessageFocusUpdate(focused)}
                    onComposerSend={() => {
                        if (!props.happyAgentOnline()) return;
                        modelUseRecord(props.modelUses, menus, taskCreate.composer);
                        store.taskCreateMessageSend();
                    }}
                    onComposerValueChange={(value) => store.taskCreateMessageUpdate(value)}
                />
            }
            emptyContent={
                <HappyAgentCreateTaskPage
                    purpose={taskCreate.purpose}
                    {...(taskCreate.error === undefined ? {} : { error: taskCreate.error })}
                    {...(props.unavailable === undefined
                        ? {}
                        : { submitDisabledReason: props.unavailable })}
                />
            }
            entries={NO_ENTRIES}
        />
    );
}

/**
 * One file Changes lists: a checkout's Git change, or a file the conversation's
 * edits touched where the work has no checkout, which Git gave no status.
 */
type HappyAgentPanelChange = Pick<
    OpenGroup["changes"][number],
    "path" | "addedLines" | "deletedLines"
> & { readonly status?: OpenGroup["changes"][number]["status"]; readonly displayPath?: string };

/**
 * One changed file as a listing entry. Under "All files" the changed ones keep
 * their status marks, so the work in progress stays findable inside the whole
 * tree rather than becoming indistinguishable from everything around it.
 */
function changeEntry(change: HappyAgentPanelChange): FileTreeBuildEntry {
    return {
        path: change.path,
        ...(change.displayPath === undefined ? {} : { displayPath: change.displayPath }),
        ...(change.status === undefined ? {} : { gitStatus: change.status }),
        ...(change.addedLines === undefined ? {} : { addedLines: change.addedLines }),
        ...(change.deletedLines === undefined ? {} : { deletedLines: change.deletedLines }),
    };
}

/** Projects only the directory pages the workspace store has materialized. */
function workspaceFileTreeNodes(
    files: HappyAgentWorkspaceFiles | undefined,
    directoryPath: string,
    expansion: FileTreeExpansion,
    changesByPath: ReadonlyMap<string, HappyAgentPanelChange>,
    depth = 0,
): FileTreeNode[] {
    const directory = files?.directories.get(directoryPath);
    if (directory === undefined) return [];
    const entries = [...directory.entries].sort((left, right) => {
        if (left.kind !== right.kind) return left.kind === "directory" ? -1 : 1;
        return fileNameCompare(left.name, right.name);
    });
    return entries.map((entry) => {
        const change = changesByPath.get(entry.path);
        const facts = {
            ...(change?.status === undefined ? {} : { gitStatus: change.status }),
            ...(change?.addedLines === undefined ? {} : { addedLines: change.addedLines }),
            ...(change?.deletedLines === undefined ? {} : { deletedLines: change.deletedLines }),
        };
        if (entry.kind === "file")
            return {
                id: entry.path,
                kind: "file" as const,
                name: entry.name,
                ...facts,
            };
        const expanded = fileTreeExpanded(expansion, entry.path, depth);
        const child = files?.directories.get(entry.path);
        return {
            id: entry.path,
            kind: "directory" as const,
            name: entry.name,
            expanded,
            ...(expanded
                ? {
                      children: workspaceFileTreeNodes(
                          files,
                          entry.path,
                          expansion,
                          changesByPath,
                          depth + 1,
                      ),
                      hasMore: child?.loading !== true && child?.nextCursor !== undefined,
                      loading: child === undefined || (child.loading && child.entries.length === 0),
                  }
                : {}),
        };
    });
}

const changeTiersEmpty: HappyAgentChangeTiersSnapshot = { tiers: [] };
const changeTiersNone = (): HappyAgentChangeTiersSnapshot => changeTiersEmpty;
const changeTiersNoSubscribe = (): (() => void) => () => undefined;

/**
 * The Changes listing with its tiers: the files no tier claims, laid out as the
 * reader chose, then a section for each tier that claimed any, laid out the same
 * way beneath its heading. `sections` names the tier behind each heading, so a
 * fold is reported against the tier rather than mistaken for a directory.
 */
function changeTierNodes(
    entries: readonly FileTreeBuildEntry[],
    tiers: readonly HappyAgentChangeTier[],
    layout: HappyAgentFileLayout,
    expansion: FileTreeExpansion,
): {
    nodes: FileTreeNode[];
    sections: ReadonlyMap<string, HappyAgentChangeTierId>;
    /** How many files are listed, every section's included. */
    files: number;
} {
    const arrange = (files: readonly FileTreeBuildEntry[]): FileTreeNode[] =>
        layout === "tree" ? fileTreeBuild(files, expansion) : fileTreeFlatten(files);
    const assignment = happyAgentChangeTiersAssign(entries, tiers);
    const sections = new Map<string, HappyAgentChangeTierId>();
    const tierNodes = assignment.tiers.map(({ tier, files }): FileTreeNode => {
        // NUL appears in no path, so a heading can never share an id with a
        // file or directory listed above it.
        const id = `\u0000tier\u0000${tier.id}`;
        sections.set(id, tier.id);
        return {
            id,
            kind: "section",
            name: tier.name.trim() === "" ? t().app.files.untitledTier : tier.name.trim(),
            count: files.length,
            expanded: !tier.collapsed,
            ...(tier.collapsed ? {} : { children: arrange(files) }),
        };
    });
    return {
        nodes: [...arrange(assignment.primary), ...tierNodes],
        sections,
        files: entries.length,
    };
}

/**
 * Changes for a task working in several checkouts: one heading per checkout,
 * folding like a tier, with that checkout's files under it split into the
 * reader's tiers as one checkout's are. Tiers match a file by its path inside
 * its checkout, and a query narrows each checkout's files the same way.
 */
function changeCheckoutNodes(
    checkouts: readonly ChangesCheckoutSection[],
    query: string,
    tiers: readonly HappyAgentChangeTier[],
    layout: HappyAgentFileLayout,
    expansion: FileTreeExpansion,
): ReturnType<typeof changeTierNodes> {
    const sections = new Map<string, HappyAgentChangeTierId>();
    let files = 0;
    const nodes = checkouts.flatMap((checkout): FileTreeNode[] => {
        const built = checkout.changes.map(changeEntry);
        const entries =
            query === ""
                ? built
                : built.filter((entry) => filePathMatches(entry.displayPath ?? entry.path, query));
        // A query that empties a checkout leaves its heading out with its files.
        if (query !== "" && entries.length === 0) return [];
        files += entries.length;
        const expanded = !expansion.closed.has(checkout.id);
        let children: FileTreeNode[] = [];
        if (expanded) {
            const assignment = happyAgentChangeTiersAssign(
                entries.map((entry) => ({ path: entry.displayPath ?? entry.path, entry })),
                tiers,
            );
            const arrange = (
                claimed: readonly { readonly entry: FileTreeBuildEntry }[],
            ): FileTreeNode[] => {
                const list = claimed.map(({ entry }) => entry);
                return layout === "tree" ? fileTreeBuild(list, expansion) : fileTreeFlatten(list);
            };
            children = [
                ...arrange(assignment.primary),
                ...assignment.tiers.map(({ tier, files: claimed }): FileTreeNode => {
                    const id = `${checkout.id}\u0000tier\u0000${tier.id}`;
                    sections.set(id, tier.id);
                    return {
                        id,
                        kind: "section",
                        name:
                            tier.name.trim() === "" ? t().app.files.untitledTier : tier.name.trim(),
                        count: claimed.length,
                        expanded: !tier.collapsed,
                        ...(tier.collapsed ? {} : { children: arrange(claimed) }),
                    };
                }),
            ];
        }
        return [
            {
                id: checkout.id,
                kind: "section",
                name: checkout.name,
                count: entries.length,
                expanded,
                checkout: checkout.checkout,
                ...(expanded ? { children } : {}),
            },
        ];
    });
    return { nodes, sections, files };
}

/** The Devices tab: one subscription to the open workspace's bridges. */
function HappyAgentDevicesSurface(props: { store: HappyAgentDeviceBridgesStore }) {
    const store = props.store;
    const devices = useSyncExternalStore(store.subscribe, store.get, store.get);
    return (
        <HappyAgentDevicesPanel
            devices={devices}
            onBridgeClose={(id) => store.bridgeClose(id)}
            onLocalToWorkspaceOpen={(workspacePort, localPort) =>
                store.localToWorkspaceOpen(workspacePort, localPort)
            }
            onUsbAttach={(busId) => store.usbAttach(busId)}
            onWorkspaceToLocalOpen={(localPort, workspacePort) =>
                store.workspaceToLocalOpen(localPort, workspacePort)
            }
        />
    );
}

/** The Files view: the checkout's changes or all its files, and where a row opens. */
function HappyAgentFilesView(props: HappyAgentFilesViewProps) {
    const all = props.scope === "all";
    const query = props.search.query;
    // Changes is whole in memory, so its query is answered right here by
    // dropping the rows that do not match. All Files cannot be: the tree holds
    // only the directories somebody opened, so filtering it would quietly
    // present a fraction of the checkout as the whole answer — the daemon ranks
    // that one and its results arrive through the snapshot.
    const entries: FileTreeBuildEntry[] = useMemo(() => {
        const built = props.changes.map(changeEntry);
        return query === "" ? built : built.filter((entry) => filePathMatches(entry.path, query));
    }, [props.changes, query]);
    const expansion: FileTreeExpansion = useMemo(
        () => ({
            opened: props.expanded,
            closed: props.collapsed,
            // All Files starts closed because every disclosure is a real daemon
            // read. Changes is already complete in memory, and what it holds is
            // the answer to "what did this touch" — so it stands open all the
            // way down and the reader sees every changed file without opening
            // a folder to find it.
            defaultDepth: all ? 0 : Number.POSITIVE_INFINITY,
        }),
        [all, props.expanded, props.collapsed],
    );
    const changesByPath = useMemo(
        () => new Map(props.changes.map((change) => [change.path, change])),
        [props.changes],
    );
    const changeTiersStore = props.changeTiers;
    const { tiers } = useSyncExternalStore(
        changeTiersStore?.subscribe ?? changeTiersNoSubscribe,
        changeTiersStore?.get ?? changeTiersNone,
        changeTiersStore?.get ?? changeTiersNone,
    );
    // The changed files split into the reader's tiers: the ones no tier claims
    // first, then one section per tier that claimed anything. A query narrows
    // the entries before they are split, so a section whose files all fail to
    // match leaves with them.
    const changeSections = props.changeSections;
    const changeListing = useMemo(
        () =>
            changeSections === undefined
                ? changeTierNodes(entries, tiers, props.layout, expansion)
                : changeCheckoutNodes(changeSections, query, tiers, props.layout, expansion),
        [changeSections, entries, query, tiers, props.layout, expansion],
    );
    const searchResults = props.search.results;
    const nodes: FileTreeNode[] = useMemo(
        () =>
            all
                ? // A query replaces the tree with the checkout's ranked answer
                  // rather than filtering it: what matched may live in
                  // directories nobody has opened, which a tree cannot show
                  // without opening them. Until the first answer arrives the
                  // tree stays, so the panel does not blank out per keystroke.
                  query !== "" && searchResults !== undefined
                    ? fileTreeRanked(
                          searchResults.map((result) => {
                              // A match that is also a changed file keeps saying
                              // so: the status is a fact about the file, not
                              // about which listing found it.
                              const change = changesByPath.get(result.path);
                              return change ? changeEntry(change) : { path: result.path };
                          }),
                      )
                    : workspaceFileTreeNodes(props.workspaceFiles, "", expansion, changesByPath)
                : changeListing.nodes,
        [all, changeListing, changesByPath, expansion, props.workspaceFiles, query, searchResults],
    );
    const loading = all ? props.workspaceFilesLoading : props.changesStatus === "loading";
    const changesUnavailable = props.changesStatus === "unavailable";
    const changesStale = !all && props.changesStatus === "stale";
    const listed = changeSections?.flatMap((section) => section.changes) ?? props.changes;
    const addedLines = listed.reduce((sum, change) => sum + (change.addedLines ?? 0), 0);
    const deletedLines = listed.reduce((sum, change) => sum + (change.deletedLines ?? 0), 0);
    const count =
        !all && (changesUnavailable || loading)
            ? undefined
            : !all && changeSections !== undefined
              ? changeListing.files
              : entries.length;
    const allFilesUnavailable =
        props.happyAgentAvailability !== undefined && props.workspaceFiles === undefined
            ? (props.happyAgentAvailabilityReason ?? t().app.files.reconnectToLoad)
            : undefined;
    return (
        <FileBrowser
            // Only Changes has a complete total and line delta;
            // All Files stays visually focused on its lazy tree.
            {...(all || changesUnavailable || loading ? {} : { addedLines, deletedLines })}
            count={count}
            emptyLabel={
                query !== ""
                    ? t().app.files.noMatches({ query })
                    : all
                      ? // A root that failed to read is not an
                        // empty folder; it is retried on the
                        // next change in the checkout. A
                        // checkout with nowhere to list from is
                        // neither, and says why.
                        props.workspaceFiles?.unavailable === "noCompute"
                          ? t().app.files.noCompute
                          : props.workspaceFiles?.unavailable === "computeOffline"
                            ? t().app.files.computeOffline
                            : props.workspaceFiles?.unavailable === "unsupported"
                              ? t().app.files.unsupported
                              : props.workspaceFiles?.unavailable === "checkoutUnavailable"
                                ? t().app.files.checkoutUnavailable
                                : props.workspaceFiles?.directories.get("")?.error
                                  ? t().app.files.loadFailed
                                  : t().app.files.none
                      : changesUnavailable
                        ? t().app.files.changesUnavailable
                        : t().app.files.noChanges
            }
            onSearchQueryChange={props.onSearchQueryChange}
            searchQuery={query}
            searching={props.search.searching}
            layout={props.layout}
            loading={loading}
            nodes={nodes}
            {...(changesStale
                ? {
                      note: t().app.view.gitScanStale,
                  }
                : {})}
            {...(props.happyAgentAvailability !== undefined && all
                ? {
                      fileActionsUnavailable:
                          props.happyAgentAvailabilityReason ?? t().app.files.reconnectToOpen,
                  }
                : {})}
            onLayoutChange={(layout: HappyAgentFileLayout) => props.onLayoutChange(layout)}
            // A review reads the open group's own Git change.
            // Beside other checkouts that is only part of what
            // is listed, and where Git keeps none it is nothing.
            {...(changeSections === undefined || props.changesStatus !== undefined
                ? { onReviewOpen: props.onReviewOpen }
                : {})}
            onDirectoryPrefetch={props.onDirectoryPrefetch}
            onFilePrefetch={props.onFilePreprocess}
            onReveal={props.onFileReveal}
            onDownload={props.onFileDownload}
            onLoadMore={props.onLoadMore}
            {...(props.happyAgentAvailability === undefined ? { onOpen: props.onFileOpen } : {})}
            onScopeChange={(scope: HappyAgentFileScope) => props.onScopeChange(scope)}
            {...(allFilesUnavailable === undefined
                ? {}
                : {
                      scopeUnavailable: {
                          all: allFilesUnavailable,
                      },
                  })}
            onSelect={(path: string) => props.onFileSelect(path)}
            onToggle={(id, expanded) => {
                // A tier's heading folds the tier, which is
                // remembered with the tier rather than with the
                // directories of this checkout.
                const tierId = all ? undefined : changeListing.sections.get(id);
                if (tierId !== undefined && changeTiersStore !== undefined)
                    changeTiersStore.tierCollapsedUpdate(tierId, !expanded);
                else props.onToggle(id, expanded);
            }}
            scope={props.scope}
            selectedId={props.selectedPath}
            {...(props.pane ? { pane: props.pane } : {})}
        />
    );
}

/**
 * What the Files view lists and how the reader has it: the open checkout's
 * changes and tree, and where a row opens.
 */
interface HappyAgentFilesViewProps {
    /** The header a task's pane gives the listing; absent, it draws its own controls. */
    pane?: PaneHeaderChrome;
    changes: readonly HappyAgentPanelChange[];
    changesStatus?: OpenGroup["changesStatus"];
    /**
     * Every checkout the task works in, each listed under its own heading in
     * place of `changes`; absent while it works in its own alone.
     */
    changeSections?: readonly ChangesCheckoutSection[];
    /**
     * The tiers Changes lists secondary files under. Read here rather than by
     * the workspace surface, so editing a tier's patterns redraws the listing
     * it regroups and nothing around it. Absent while the host has no
     * workspace to remember them in, when every change is listed together.
     */
    changeTiers?: HappyAgentChangeTiersStore;
    expanded: ReadonlySet<string>;
    collapsed: ReadonlySet<string>;
    layout: HappyAgentFileLayout;
    onFileOpen: (path: string) => void;
    onFilePreprocess: (path: string) => void;
    /** Shows a listed file or directory in Finder, where the host can. */
    onFileReveal?: (path: string) => void;
    /** Saves a listed file to this machine. */
    onFileDownload?: (path: string) => void;
    onFileSelect: (path: string) => void;
    onLayoutChange: (layout: HappyAgentFileLayout) => void;
    /** Opens every change in this checkout as one stream. */
    onReviewOpen: () => void;
    onScopeChange: (scope: HappyAgentFileScope) => void;
    onToggle: (path: string, expanded: boolean) => void;
    onDirectoryPrefetch: (path: string) => void;
    onLoadMore: (path: string) => void;
    /** Owning Happy Agent availability applied to every retained terminal tab. */
    happyAgentAvailability?: "reconnecting" | "unavailable";
    happyAgentAvailabilityReason?: string;
    scope: HappyAgentFileScope;
    /** What the reader is looking for in the listing, and what the checkout found. */
    search: HappyAgentFileSearch;
    onSearchQueryChange: (query: string) => void;
    selectedPath?: string;
    workspaceFiles?: HappyAgentWorkspaceFiles;
    workspaceFilesLoading: boolean;
}

function HappyAgentPanelBody(
    props: HappyAgentFilesViewProps & {
        /** Opens a web page in the machine's browser. */
        externalOpen: (url: string) => void;
        /** The workspace whose views the panel's tabs live and are let go with. */
        workspace: HappyAgentWorkspaceStore;
        /** A task's shared side pane, ahead of this viewer's own views. */
        shared?: HappyAgentPanelShared;
        /** The document a new tab here asked for and the Happy Agent refused. */
        startRefused?: BrowserStartRefusal;
        /** The group whose panel this is, whose artifact tab reads its own viewer. */
        groupId?: HappyAgentGroupId;
        activity?: HappyAgentConversationSnapshot;
        /** The repositories the open chat's agent checked out, listed in the Activity tab. */
        repositories?: readonly ActivityRepositoryRow[];
        /** Settings' own dialogs, opened from the computer's and repositories' rows. */
        settingsDialogs?: ActivitySettingsDialogs;
        /** What the work changed and published, leading the Activity tab when there is any. */
        work?: ReactNode;
        /** The open conversation's agent's activities, leading the Activity tab. */
        activityGroups?: ReactNode;
        /**
         * What the open chat has published, offered only where the machine keeps
         * artifacts: the machine's artifact stores, the chat the list narrows to,
         * the places it names, and where an artifact opens.
         */
        artifacts?: {
            readonly artifacts: HappyAgentArtifacts;
            readonly context: HappyAgentArtifactChatContext | undefined;
            readonly places: HappyAgentArtifactPlaces;
            readonly onOpen: (artifactId: string) => void;
            /** Shows an HTML artifact opened here as a site of its own. */
            readonly page?: HtmlPreviewRenderer;
            /** Reads and opens the `happy://` links to Happy entities a document carries. */
            readonly entities?: MessageReferences;
            /** Follows a file link a document carries. */
            readonly onFileLinkOpen?: FileLinkOpenHandler;
        };
        browserContent?: BrowserContentRenderer;
        browserConnectionId: string | null;
        /** Opens Settings › Browser, from the gear on a browser tab. */
        onBrowserSettingsOpen?: () => void;
        htmlPreview?: HtmlPreviewRenderer;
        mediaWindow?: MediaWindowOpener;
        canStartBrowser: boolean;
        /** Turns a new tab into a new untitled document, where this Happy Agent keeps artifacts. */
        onDocumentNew?: (replacing: HappyAgentPanelTabId) => void;
        /**
         * The open workspace's local bridges, where the host can bridge to its
         * machine. Its Happy Agent says whether Devices is offered at all.
         */
        devices?: {
            readonly groupId: HappyAgentGroupId;
            readonly support: HappyAgentDeviceBridgeSupportStore;
            readonly bridges: HappyAgentDeviceBridgesStore;
        };
        closeShortcut?: KeyboardShortcut;
        /** Reference clock for elapsed subagent activity. */
        now: number;
        /** Selects Activity through the owning workspace. */
        onActivityOpen: () => void;
        /** Selects the session Usage tab through the owning workspace. */
        onUsageOpen: () => void;
        /** Stops one background process from the Activity tab. */
        onActivityProcessStop?: (processId: number) => void;
        /** Opens one delegated child session from the Activity tab. */
        onSubagentSelect?: (sessionId: string) => void;
        /** Shows the panel viewer's file in Finder, where the host can. */
        onPanelFileReveal?: () => void;
        /** The file the viewer tab is on, read out of the transcript beside it. */
        panelFile?: HappyAgentFileTabSnapshot;
        /**
         * Draws one open file. It is the workspace's own file body, so the file
         * beside a conversation is the identical surface to the file in a
         * main-content tab — same header, same Rendered / Source, same editor,
         * same Command-S.
         */
        fileBody: (file: HappyAgentFileTabSnapshot) => ReactNode;
        onPanelFileClose: () => void;
        /** Moves one view out of this panel and into the main content. */
        onViewTransfer: (viewId: string) => void;
        /** Closes one panel view through the same route used by Cmd-W. */
        onViewClose: (viewId: string) => void;
        panel: HappyAgentPanelSnapshot;
        /** Everything the conversation did to the file the change tab is showing. */
        changeDiff?: ConversationFileDiff;
        previewTool?: ConversationToolCall;
        /** The presented file the Preview tab shows instead of its call, when it names one. */
        previewMedia?: HappyAgentPreviewMedia;
        /** Reads a presented document for the preview's viewer. */
        toolMediaDocument?: HappyAgentToolMediaDocumentStore;
        store: HappyAgentPanelStore;
    },
) {
    const windowSearch = use(WindowSearchContext);
    // Only the tabs this side is holding: one the reader moved into the main
    // content is drawn there, and the panel neither lists it nor renders it.
    const panelTools = toolTabsPlaced(props.panel, "panel");
    // A cloud task shows Files and its files as shared tabs, never as views
    // of this viewer's own; one left open here is not drawn. A file read
    // through a link out of the task's tree is still previewed here.
    const localHidden = (id: string): boolean =>
        props.shared !== undefined && taskPanelViewHidden(id, props.panelFile);
    // While a task's shared tab is in front, none of this viewer's views is.
    const activeViewId: HappyAgentPanelSnapshot["activeViewId"] | "shared" | "start" =
        props.shared?.front !== undefined
            ? "shared"
            : (props.shared?.own ?? props.panel.activeViewId);
    const shared = props.shared;
    const sharedHas = (id: string) => shared?.tabs.some((tab) => tab.id === id) === true;
    const activeToolTab = panelTools.find((tab) => tab.id === activeViewId);
    const panelFile = props.panelFile;
    // The artifact a reference opened here, named by the same live title the
    // reference itself reads as.
    const titlesStore = props.artifacts?.artifacts.titles() ?? artifactTitlesStoreNoop;
    const titles = useSyncExternalStore(titlesStore.subscribe, titlesStore.get, titlesStore.get);
    // The computer and the repositories Activity lists open the dialogs
    // Settings opens for them, read from Settings' own stores while Activity
    // is in front: a row opens once its store lists what it names.
    const dialogs = props.settingsDialogs;
    const activityCompute =
        activeViewId === "activity" && props.activity?.compute?.kind === "computer"
            ? props.activity.compute
            : undefined;
    const computeStore =
        (activityCompute ? dialogs?.compute : undefined) ?? happyAgentComputeStoreNoop;
    const compute = useSyncExternalStore(
        computeStore.subscribe,
        computeStore.get,
        computeStore.get,
    );
    const repositoriesStore =
        (activeViewId === "activity" && (props.repositories?.length ?? 0) > 0
            ? dialogs?.repositories
            : undefined) ?? happyAgentRepositoriesStoreNoop;
    const repositories = useSyncExternalStore(
        repositoriesStore.subscribe,
        repositoriesStore.get,
        repositoriesStore.get,
    );
    const computeDialog =
        compute.machineDetail !== undefined || compute.machineDeletion !== undefined;
    const repositoryDialog = repositories.open !== undefined;
    const policiesStore =
        ((computeDialog || repositoryDialog) && dialogs?.policies) || happyAgentPoliciesStoreNoop;
    const policies = useSyncExternalStore(
        policiesStore.subscribe,
        policiesStore.get,
        policiesStore.get,
    );
    const pluginsStore = (repositoryDialog && dialogs?.plugins) || happyAgentPluginsStoreNone;
    const plugins = useSyncExternalStore(
        pluginsStore.subscribe,
        pluginsStore.get,
        pluginsStore.get,
    );
    const computeOpenable =
        activityCompute !== undefined &&
        compute.machines.some((machine) => machine.id === activityCompute.computerId);
    const activityRepositories = props.repositories?.map((repository) =>
        repositories.repositories.some((listed) => listed.id === repository.repositoryId)
            ? { ...repository, openable: true }
            : repository,
    );
    const artifactView = props.panel.artifactView;
    const artifactTabLabel =
        artifactView === undefined
            ? t().app.attachments.artifact
            : artifactTabLabelOf(titles, titlesStore, artifactView.artifactId);
    const activityBackgroundProcesses = props.activity
        ? props.activity.backgroundProcesses.filter((process) =>
              props.activity?.detachedBackgroundProcessIds.has(process.id),
          )
        : [];
    // Activity is always first, wherever the panel is: it never closes, so the
    // pane is never empty.
    const activityTab: TabItem = {
        closable: false,
        pinned: true,
        icon: "feed",
        id: "activity",
        label: t().app.rows.activity,
    };
    const baseTabs: TabItem[] = [
        ...(props.panel.filesViewOpen && !localHidden("files")
            ? [{ closable: true, icon: "files" as const, id: "files", label: t().app.view.files }]
            : []),
        ...(props.artifacts
            ? [
                  {
                      closable: false,
                      icon: "package" as const,
                      id: "artifacts",
                      label: t().app.rows.artifacts,
                  },
              ]
            : []),
        ...(props.panel.usageViewOpen
            ? [
                  {
                      closable: true,
                      icon: "clock" as const,
                      id: "usage",
                      label: t().app.settings.categories.usage.label,
                  },
              ]
            : []),
        ...(props.panel.devicesViewOpen && props.devices
            ? [
                  {
                      closable: true,
                      icon: "link" as const,
                      id: "devices",
                      label: t().app.settings.categories.devices.label,
                  },
              ]
            : []),
        ...(props.panel.fileViewOpen && panelFile && !localHidden(HAPPY_AGENT_PANEL_FILE_VIEW_ID)
            ? [
                  {
                      ...fileTabItem(panelFile),
                      closable: true,
                      id: HAPPY_AGENT_PANEL_FILE_VIEW_ID,
                      // The viewer holds whatever the transcript last pointed
                      // at, so it is marked as the replaceable tab it is.
                      preview: true,
                  } satisfies TabItem,
              ]
            : []),
        ...(props.panel.artifactView && props.artifacts
            ? [
                  {
                      closable: true,
                      icon: "package" as const,
                      id: "artifact",
                      label: artifactTabLabel,
                      // Like the file viewer, it holds whatever the transcript
                      // last pointed at, so it is the replaceable tab it is.
                      preview: true,
                  } satisfies TabItem,
              ]
            : []),
        ...(props.panel.previewEntryId
            ? [
                  {
                      closable: true,
                      icon:
                          props.previewTool?.presentation?.type === "fileDiff" || props.previewMedia
                              ? ("doc" as const)
                              : props.previewTool?.presentation?.type === "execCommand" ||
                                  props.previewTool?.presentation?.type ===
                                      "backgroundTerminalInteraction"
                                ? ("terminal" as const)
                                : ("zap" as const),
                      id: "preview",
                      label: t().app.preview.title,
                      preview: true,
                  },
              ]
            : []),
        ...(props.panel.changeViewPath && !localHidden("change")
            ? [
                  {
                      closable: true,
                      icon: "doc" as const,
                      id: "change",
                      label: props.panel.changeViewPath.slice(
                          props.panel.changeViewPath.lastIndexOf("/") + 1,
                      ),
                      preview: true,
                  } satisfies TabItem,
              ]
            : []),
        ...toolTabItems(panelTools),
    ];
    // Selecting Activity or a shared tab does not remove any of the local tabs.
    const tabs = baseTabs.filter(
        (tab) => tab.id !== "artifacts" && tab.id !== "usage" && tab.id !== "devices",
    );
    // The strip: Activity, a task's shared tabs, this viewer's own, and the
    // new tab while it is open. A task's strip names its tabs, with no kind icon.
    const strip: TabItem[] = shared
        ? [
              activityTab,
              ...[
                  ...shared.tabs,
                  ...tabs,
                  ...(shared.startOpen
                      ? [{ closable: true, id: "start", label: t().app.view.newTab }]
                      : []),
              ].map(taskStripItem),
          ]
        : [activityTab, ...tabs];
    return (
        <>
            {/* The whole panel accepts a tab dragged out of the main strip,
                rather than a target inside it: the reader is aiming at this
                side of the window, not at a stripe within it. */}
            <TransferZone
                icon="panel-expand"
                id={TRANSFER_ZONE_PANEL}
                label={t().app.view.openInPanel}
            >
                <TabbedPane
                    actions={
                        // A task's new tab offers what can be started; a
                        // checkout's is a page that has not been anywhere.
                        shared || props.canStartBrowser ? (
                            <Button
                                aria-label={t().app.view.newTab}
                                icon="plus"
                                iconOnly
                                onClick={() =>
                                    shared ? shared.onStart() : props.store.browserAdd()
                                }
                                size="small"
                                variant="ghost"
                            />
                        ) : undefined
                    }
                    activeId={props.shared?.front ?? activeViewId}
                    // A task's side pane always holds Activity, so it always
                    // shows its strip, in the band the pane holds clear.
                    {...(shared === undefined
                        ? {}
                        : {
                              barOverlay: true,
                              barHeld: !shared.frontChat,
                              barFloat: shared.frontChat,
                          })}
                    tabSizing="content"
                    closePresentation="overlay"
                    overflowFade
                    size="medium"
                    closeLabel={t().app.tabs.close}
                    {...(props.closeShortcut ? { closeShortcut: props.closeShortcut } : {})}
                    onClose={(tabId) => {
                        if (shared && sharedHas(tabId)) shared.onClose(tabId);
                        else if (shared && tabId === "start") shared.onStartClose();
                        else props.onViewClose(tabId);
                    }}
                    {...(shared
                        ? {
                              onReorder: (ids: readonly string[], movedId: string) =>
                                  shared.onReorder(ids, movedId),
                          }
                        : {})}
                    onSelect={(tabId) => {
                        if (shared && sharedHas(tabId)) {
                            shared.onSelect(tabId);
                            return;
                        }
                        if (tabId === "start") shared?.onStart();
                        else if (tabId === "files") props.store.filesSelect();
                        else if (tabId === "artifacts") props.store.artifactsSelect();
                        else if (tabId === "activity") props.onActivityOpen();
                        else if (tabId === "usage") props.onUsageOpen();
                        else if (tabId === "devices") props.store.devicesSelect();
                        else if (tabId === "preview" && props.panel.previewEntryId)
                            props.store.previewOpen(props.panel.previewEntryId);
                        else if (tabId === "change" && props.panel.changeViewPath)
                            props.store.changeViewOpen(props.panel.changeViewPath);
                        else if (tabId === HAPPY_AGENT_PANEL_FILE_VIEW_ID)
                            props.store.fileViewOpen();
                        else if (tabId === "artifact" && props.panel.artifactView)
                            props.store.artifactViewOpen(
                                props.panel.artifactView.artifactId,
                                props.panel.artifactView.version,
                            );
                        else props.store.tabSelect(tabId as HappyAgentPanelTabId);
                    }}
                    onTransfer={props.onViewTransfer}
                    tabMenuItems={(tab) =>
                        shared && sharedHas(tab.id)
                            ? shared.menuItems(tab.id)
                            : tab.id === HAPPY_AGENT_PANEL_FILE_VIEW_ID &&
                                props.onPanelFileReveal !== undefined
                              ? [fileTabRevealItem()]
                              : []
                    }
                    onTabMenuSelect={(tab, actionId) => {
                        if (shared && sharedHas(tab.id)) {
                            shared.onMenuSelect(tab.id, actionId);
                            return;
                        }
                        if (
                            tab.id === HAPPY_AGENT_PANEL_FILE_VIEW_ID &&
                            actionId === fileTabRevealItem().id
                        )
                            props.onPanelFileReveal?.();
                    }}
                    tabs={strip}
                    // The listing opens content rather than being content, and a
                    // tool-call preview is bound to an entry of the conversation
                    // the main content is showing; neither has a form over there.
                    // A file read through a link into another workspace is a
                    // preview beside this conversation, not one of this
                    // checkout's tabs. An open artifact becomes a main-content
                    // tab of its own. A task's main is its own chat, so nothing
                    // leaves a task's side pane.
                    transferable={(tab) =>
                        shared === undefined &&
                        tab.id !== "files" &&
                        tab.id !== "artifacts" &&
                        tab.id !== "activity" &&
                        tab.id !== "start" &&
                        tab.id !== "usage" &&
                        tab.id !== "devices" &&
                        tab.id !== "preview" &&
                        tab.id !== "change" &&
                        !(tab.id === HAPPY_AGENT_PANEL_FILE_VIEW_ID && panelFile?.linked) &&
                        // Another chat and another checkout's changes are read
                        // beside this conversation, not opened in its place.
                        !panelTools.some((tool) => tool.id === tab.id && tool.kind === "chat")
                    }
                    transferTargets={panelTransferTargets()}
                >
                    {shared ? (
                        <RetainedViews
                            {...(shared.front === undefined ? {} : { activeId: shared.front })}
                            views={shared.views("strip")}
                        />
                    ) : null}
                    <HappyAgentPanelToolViews
                        activeId={activeViewId}
                        {...(props.artifacts && props.panel.artifactView && props.groupId
                            ? {
                                  artifact: {
                                      groupId: props.groupId,
                                      view: props.panel.artifactView,
                                      artifacts: props.artifacts.artifacts,
                                      content: (
                                          <HappyAgentArtifactPanelViewerSurface
                                              artifacts={props.artifacts.artifacts}
                                              capture={conversationPageCapture(props.workspace)}
                                              onLiveOpen={(artifactId, live, title) => {
                                                  // The page takes the artifact tab's place.
                                                  if (
                                                      props.store.artifactBrowserOpen(
                                                          artifactId,
                                                          live,
                                                          title,
                                                      )
                                                  )
                                                      props.store.artifactViewClose();
                                              }}
                                              {...(props.browserContent
                                                  ? {
                                                        artifactLive: artifactLiveRendererCreate(
                                                            props.browserContent,
                                                            props.browserConnectionId,
                                                        ),
                                                    }
                                                  : {})}
                                              {...(props.artifacts.entities
                                                  ? { entities: props.artifacts.entities }
                                                  : {})}
                                              {...(props.artifacts.onFileLinkOpen
                                                  ? {
                                                        onFileLinkOpen:
                                                            props.artifacts.onFileLinkOpen,
                                                    }
                                                  : {})}
                                              {...(props.artifacts.page
                                                  ? { artifactPage: props.artifacts.page }
                                                  : {})}
                                              places={props.artifacts.places}
                                              onVersionChange={(version) =>
                                                  props.store.artifactVersionUpdate(
                                                      "artifact",
                                                      version,
                                                  )
                                              }
                                              view={props.panel.artifactView}
                                              viewerId={panelArtifactViewId(props.groupId)}
                                          />
                                      ),
                                  },
                              }
                            : {})}
                        context={{
                            externalOpen: props.externalOpen,
                            store: props.store,
                            browsersLive: props.workspace.browsersLive,
                            browserConnectionId: props.browserConnectionId,
                            pageCapture: conversationPageCapture(props.workspace),
                            ...(props.browserContent
                                ? { browserContent: props.browserContent }
                                : {}),
                            ...(props.activity?.compute
                                ? (() => {
                                      const computer = browserComputerContextOf(
                                          props.activity.compute,
                                      );
                                      return computer === undefined
                                          ? {}
                                          : { browserComputer: computer };
                                  })()
                                : {}),
                            ...(props.onBrowserSettingsOpen
                                ? { browserSettingsOpen: props.onBrowserSettingsOpen }
                                : {}),
                            browserStart: (tabId) => ({
                                tools: [
                                    ...(props.canStartBrowser &&
                                    props.panel.terminalRefusal === undefined
                                        ? [
                                              {
                                                  id: "terminal",
                                                  icon: "terminal",
                                                  label: t().app.view.terminal,
                                                  onSelect: () => props.store.terminalAdd(tabId),
                                              } satisfies BrowserStartTool,
                                          ]
                                        : []),
                                    ...(props.onDocumentNew
                                        ? [
                                              {
                                                  id: "document",
                                                  icon: "doc",
                                                  label: t().app.attachments.document,
                                                  onSelect: () => props.onDocumentNew?.(tabId),
                                              } satisfies BrowserStartTool,
                                          ]
                                        : []),
                                ],
                                recent: props.panel.browserRecent,
                                ...(windowSearch ? { onSearch: windowSearch } : {}),
                                ...(!props.shared && props.startRefused
                                    ? { refused: props.startRefused }
                                    : {}),
                            }),
                            ...(props.happyAgentAvailability === undefined
                                ? {}
                                : {
                                      happyAgentAvailability: props.happyAgentAvailability,
                                      ...(props.happyAgentAvailabilityReason === undefined
                                          ? {}
                                          : {
                                                happyAgentAvailabilityReason:
                                                    props.happyAgentAvailabilityReason,
                                            }),
                                  }),
                        }}
                        tabs={panelTools}
                        workspace={props.workspace}
                    />
                    {activeViewId === "files" ? (
                        <HappyAgentFilesView {...props} />
                    ) : activeViewId === "artifacts" ? (
                        props.artifacts ? (
                            <HappyAgentArtifactsPanelSurface
                                artifacts={props.artifacts.artifacts}
                                {...(props.artifacts.context === undefined
                                    ? {}
                                    : { context: props.artifacts.context })}
                                onArtifactOpen={props.artifacts.onOpen}
                                places={props.artifacts.places}
                            />
                        ) : (
                            <EmptyState
                                description={t().app.view.artifactsUnsupported}
                                icon="package"
                                size="panel"
                                title={t().app.view.noArtifacts}
                            />
                        )
                    ) : activeViewId === "artifact" ? (
                        props.artifacts && props.panel.artifactView ? null : (
                            <EmptyState
                                description={t().app.view.artifactGone}
                                icon="package"
                                size="panel"
                                title={t().app.view.noArtifactOpen}
                            />
                        )
                    ) : activeViewId === "start" && shared ? (
                        // A task's new tab: a page that has not been anywhere,
                        // whose bar takes the address. The page it is asked
                        // for opens as a shared tab in its place.
                        <BrowserPanel
                            active
                            {...(shared.browserContext ? { context: shared.browserContext } : {})}
                            initialUrl="about:blank"
                            onPageOpen={shared.addPage}
                            start={{
                                tools: shared.addTools,
                                ...(windowSearch ? { onSearch: windowSearch } : {}),
                                recent: props.panel.browserRecent,
                                ...(props.startRefused ? { refused: props.startRefused } : {}),
                            }}
                        />
                    ) : activeViewId === "activity" ? (
                        <HappyAgentActivityPanel
                            backgroundProcesses={activityBackgroundProcesses}
                            {...(props.activity?.compute
                                ? { compute: activityComputeOf(props.activity.compute) }
                                : {})}
                            {...(activityRepositories
                                ? {
                                      repositories: activityRepositories,
                                      onRepositoryOpen: (id: string) => {
                                          const row = activityRepositories.find(
                                              (repository) => repository.id === id,
                                          );
                                          if (row)
                                              repositoriesStore.repositoryOpen(row.repositoryId);
                                      },
                                  }
                                : {})}
                            {...(computeOpenable && activityCompute
                                ? {
                                      onComputeOpen: () =>
                                          computeStore.machineDetailOpen(
                                              activityCompute.computerId,
                                          ),
                                  }
                                : {})}
                            {...(props.activity?.goal ? { goal: props.activity.goal } : {})}
                            {...(props.work === undefined && props.activityGroups === undefined
                                ? {}
                                : {
                                      leading: (
                                          <>
                                              {props.activityGroups}
                                              {props.work}
                                          </>
                                      ),
                                  })}
                            now={props.now}
                            onBackgroundProcessStop={props.onActivityProcessStop}
                            onSubagentSelect={props.onSubagentSelect}
                            placement="panel"
                            subagents={props.activity?.subagents ?? []}
                            tasks={props.activity?.tasks ?? []}
                        />
                    ) : activeViewId === "usage" ? (
                        props.activity ? (
                            <HappyAgentUsagePanel
                                error={props.activity.usageError}
                                loading={props.activity.usageLoading}
                                placement="panel"
                                usage={props.activity.usage}
                            />
                        ) : (
                            <EmptyState
                                description={t().app.view.usageEmptyDescription}
                                icon="clock"
                                size="panel"
                                title={t().app.view.noSessionUsage}
                            />
                        )
                    ) : activeViewId === "devices" ? (
                        props.devices ? (
                            <HappyAgentDevicesSurface
                                // Another workspace is another store: what was
                                // typed for one does not carry to the next.
                                key={props.devices.groupId}
                                store={props.devices.bridges}
                            />
                        ) : (
                            <EmptyState
                                description={t().app.view.devicesEmptyDescription}
                                icon="link"
                                size="panel"
                                title={t().app.view.noDevicesHere}
                            />
                        )
                    ) : activeViewId === "preview" ? (
                        props.previewMedia && props.toolMediaDocument ? (
                            <HappyAgentToolMediaPreview
                                documents={props.toolMediaDocument}
                                media={props.previewMedia}
                                onClose={() => props.store.previewClose()}
                            />
                        ) : props.previewTool ? (
                            <ToolCallPreview tool={props.previewTool} />
                        ) : (
                            <EmptyState
                                description={t().app.view.callGone}
                                icon="zap"
                                size="panel"
                                title={t().app.view.previewUnavailable}
                            />
                        )
                    ) : activeViewId === "change" ? (
                        props.changeDiff ? (
                            <FileChangeDiff file={props.changeDiff} />
                        ) : (
                            <EmptyState
                                description={t().app.view.changesGone}
                                icon="doc"
                                size="panel"
                                title={t().app.view.noChanges}
                            />
                        )
                    ) : activeViewId === HAPPY_AGENT_PANEL_FILE_VIEW_ID ? (
                        panelFile ? (
                            props.fileBody(panelFile)
                        ) : (
                            <EmptyState
                                description={t().app.view.fileGone}
                                icon="doc"
                                size="panel"
                                title={t().app.view.noFileOpen}
                            />
                        )
                    ) : activeToolTab || activeViewId === "shared" ? null : ( // Already drawn above: a tool or a task's shared tab.
                        <EmptyState
                            description={t().app.view.nothingSelectedDescription}
                            icon="files"
                            size="panel"
                            title={t().app.view.nothingSelected}
                        />
                    )}
                </TabbedPane>
            </TransferZone>
            {computeDialog ? (
                <AppComputeMachineDialogs
                    policies={policies}
                    snapshot={compute}
                    store={computeStore}
                />
            ) : null}
            {repositoryDialog ? (
                <AppRepositoryDialog
                    {...(dialogs?.onPluginOpen ? { onPluginOpen: dialogs.onPluginOpen } : {})}
                    {...(dialogs?.onSecretsOpen ? { onSecretsOpen: dialogs.onSecretsOpen } : {})}
                    plugins={plugins}
                    policies={policies}
                    snapshot={repositories}
                    store={repositoriesStore}
                />
            ) : null}
        </>
    );
}

/**
 * Whether a file is one the shell's separate window has a viewer for. Pictures
 * and recordings are; a document, a listing, or an archive is not, and offering
 * to open one in a window that could only say so again would be a control that
 * does nothing.
 */
function mediaWindowShowable(kind: FilePreviewKind): boolean {
    return kind === "image" || kind === "video";
}

/**
 * One terminal tab. It reads the terminal's own store, which is the only thing in
 * this surface that changes on every frame of output, and hands it to the shared
 * `TerminalPanel` with no height of its own so it fills the panel column. The tab
 * names it and closes it, so the panel draws no chrome of its own above the grid.
 */
/**
 * The bodies of the live tool tabs on one side of the workspace, written once
 * and rendered by whichever side is currently holding them: moving a tab across
 * the window changes which strip draws it and nothing about what it is.
 *
 * Browser pages are all mounted together and only one is shown, because a page that
 * stopped being looked at is still loaded and unmounting it would throw the
 * session away; a terminal is drawn only while it is on screen, and its process
 * outlives its view because the store, not this component, is what holds it.
 *
 * Moving a terminal across the window therefore costs it nothing: the view is
 * rebuilt on the other side and attaches to the same running shell. A page
 * cannot be given that promise. An iframe reloads whenever it is moved to a
 * different parent — that is the browser's rule, not this component's, and no
 * arrangement of React can move a node without moving it. So a page that
 * changes sides loads again, from the address the store kept for it, which is
 * why the address lives in the store and not in the frame.
 */
/** Another conversation read in a panel tab: its transcript, without a composer. */
function HappyAgentPanelChatSurface(props: {
    /** The chat read here; absent while its store is not there yet. */
    readonly chat: HappyAgentPanelChatStore | undefined;
    /** Where an artifact the transcript shows opens beside it. */
    readonly artifactOpen: (artifactId: HappyAgentArtifactId, version?: number) => void;
    readonly externalOpen: (url: string) => void;
}) {
    const chat = props.chat ?? happyAgentPanelChatNone;
    const spaceOpen = use(SpaceOpenContext)?.openInChat;
    const snapshot = useSyncExternalStore(chat.subscribe, chat.get, chat.get);
    const chatSnapshot = snapshot.type === "ready" ? snapshot.chat : undefined;
    const linkPreviews = useLinkPreviews();
    if (snapshot.type === "error")
        return (
            <EmptyState
                description={snapshot.message}
                icon="alert"
                size="panel"
                title={t().app.view.chatNotOpened}
            />
        );
    return (
        <ConversationView
            {...linkPreviews}
            {...(spaceOpen
                ? {
                      inlinePages: {
                          spaceOpen,
                          artifacts: inlineArtifactsStoreNoop.get(),
                          artifactsRequest: inlineArtifactsStoreNoop.request,
                          artifactOpen: props.artifactOpen,
                          pageOpen: props.externalOpen,
                      },
                  }
                : {})}
            {...(chatSnapshot ? { conversationId: chatSnapshot.sessionId } : {})}
            entries={chatSnapshot?.entries ?? []}
            {...(chatSnapshot ? { messageArrivals: chatSnapshot.arrivals } : {})}
            steeringSendId={chatSnapshot?.steeringSendId}
            {...(chatSnapshot ? { expandedTurnIds: chatSnapshot.expandedTurnIds } : {})}
            {...(chatSnapshot ? { expandedMessageIds: chatSnapshot.expandedMessageIds } : {})}
            onMessageExpandedChange={chat.messageExpandedSet}
            loading={chatSnapshot === undefined}
            onTraceToggle={chat.turnTraceToggle}
            onTracesSeen={chat.turnTracesSeen}
            running={chatSnapshot?.runStatus === "running"}
        />
    );
}

/**
 * What a chat tab reads when its store is already gone, or not there yet:
 * nothing, loading. One snapshot, the same on every read, as an external
 * store's must be: a new one each time is a change each time, and React
 * renders again for ever.
 */
const happyAgentPanelChatLoading: HappyAgentPanelChatSnapshot = { type: "loading" };
const happyAgentPanelChatNone: HappyAgentPanelChatStore = {
    get: () => happyAgentPanelChatLoading,
    subscribe: () => () => undefined,
    turnTraceToggle: () => undefined,
    messageExpandedSet: () => undefined,
    turnTracesSeen: () => undefined,
};

/**
 * Another agent's chat as a shared tab of a task: its transcript, read for as
 * long as the tab is on screen. It only reads, as a chat tab in the panel
 * does; the reader writes to it by opening it.
 */
function HappyAgentTaskChatView(props: {
    readonly agentId: HappyAgentSessionId;
    readonly workspace: HappyAgentWorkspaceStore;
    readonly artifactOpen: (artifactId: HappyAgentArtifactId, version?: number) => void;
    readonly externalOpen: (url: string) => void;
}) {
    const chat = useDisposableLease(props.agentId, () =>
        props.workspace.conversationWatch(props.agentId),
    );
    return (
        <HappyAgentPanelChatSurface
            artifactOpen={props.artifactOpen}
            chat={chat}
            externalOpen={props.externalOpen}
        />
    );
}

/**
 * An artifact as a shared tab of a task, read through a viewer of the tab's
 * own and held at the version the layout names, `null` following the latest.
 */
function HappyAgentTaskArtifactView(props: {
    readonly artifacts: HappyAgentArtifacts;
    readonly viewerId: string;
    readonly artifactId: HappyAgentArtifactId;
    readonly version: number | null;
    readonly entities: MessageReferences;
    readonly onFileLinkOpen: FileLinkOpenHandler;
    readonly artifactPage?: HtmlPreviewRenderer;
    readonly artifactLive?: ArtifactLiveRenderer;
    readonly places: HappyAgentArtifactPlaces;
    /** Holds the tab at the version the reader picked, for everyone; absent is the latest. */
    readonly onVersionChange: (version: number | undefined) => void;
    /** The header the tab's pane gives it. */
    readonly pane: PaneHeaderChrome;
}) {
    const version = props.version ?? undefined;
    useArtifactViewerReady(props.artifacts.tabViewer(props.viewerId), props.artifactId, version);
    return (
        <HappyAgentArtifactTabSurface
            artifacts={props.artifacts}
            entities={props.entities}
            onFileLinkOpen={props.onFileLinkOpen}
            {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
            {...(props.artifactLive ? { artifactLive: props.artifactLive } : {})}
            places={props.places}
            onVersionChange={props.onVersionChange}
            pane={props.pane}
            tab={{
                id: props.viewerId as HappyAgentPanelTabId,
                kind: "artifact",
                label: "",
                placement: "main",
                artifactId: props.artifactId,
                ...(version === undefined ? {} : { version }),
            }}
        />
    );
}

/**
 * A file as a shared tab of a task, in the view the layout names. The tab
 * holds the file for as long as it is drawn, through a lease of its own, and
 * draws it with the workspace's file body.
 */
function HappyAgentTaskFileView(props: {
    readonly workspace: HappyAgentWorkspaceStore;
    readonly groupId: HappyAgentGroupId;
    readonly path: string;
    readonly view: HappyAgentFileTabKind;
    /** The workspace's file tabs as the surface last read them. */
    readonly files: readonly HappyAgentFileTabSnapshot[];
    readonly body: (file: HappyAgentFileTabSnapshot) => ReactNode;
    /** The header the tab's pane gives it, which the file's body draws once it is there. */
    readonly pane: PaneHeaderChrome;
}) {
    const lease = useDisposableLease(`${props.groupId}\u0000${props.view}\u0000${props.path}`, () =>
        props.workspace.taskFileWatch(props.groupId, props.path, props.view),
    );
    const file =
        lease === undefined ? undefined : props.files.find((tab) => tab.id === lease.tabId);
    // The one commit before the lease is taken draws only the header, rather
    // than a loading state the file body is about to draw itself.
    if (file === undefined) {
        const name = props.path.split("/").at(-1) ?? props.path;
        return <PaneHeader chrome={props.pane} label={name} title={name} />;
    }
    return props.body(file);
}

/** What a Gen UI card on an automaton's canvas can do: open what it links to, and copy. */
const AUTOMATON_GEN_UI_ACTIONS: ReadonlySet<GenUiActionType> = new Set(["open", "copy"]);

/**
 * An automaton's page has no pane beside its chat, so what a link in its chat
 * or on its canvas names (an artifact or document, a file, another agent's
 * chat) opens over the whole window, in the window's one peek: Escape, the dim and Back close
 * it, and Make it main opens the thing for real. It reads its thing with the
 * same views a task's peek does, and writes nothing.
 */
function HappyAgentAutomatonPeekHost(props: {
    readonly place: HappyAgentWorkspacePlaceStore;
    readonly workspace: HappyAgentWorkspaceStore;
    /** The automaton's chat, whose own files a link names by path. */
    readonly location: HappyAgentSessionLocation;
    readonly artifacts: HappyAgentArtifacts | undefined;
    readonly places: HappyAgentArtifactPlaces;
    readonly instanceId: string | undefined;
    readonly webOrigin: string | undefined;
    readonly appearance: "dark" | "light";
    readonly platform?: "desktop" | "web";
    readonly artifactPage?: HtmlPreviewRenderer;
    readonly artifactLive?: ArtifactLiveRenderer;
    readonly htmlPreview?: HtmlPreviewRenderer;
    readonly mediaWindow?: MediaWindowOpener;
    readonly happyAgentOnline: () => boolean;
    readonly onExternalLinkOpen: (url: string) => void;
    /** Opens an artifact's own page, for good. */
    readonly onArtifactMain?: (artifactId: HappyAgentArtifactId) => void;
    /** Opens an agent's chat, for good. */
    readonly onChatMain: (groupId: HappyAgentGroupId, agentId: HappyAgentSessionId) => void;
    /** Opens a Gen UI card's link that names nothing the peek shows, as a chat's card does. */
    readonly linkOpen: (url: string) => void;
    readonly children: (links: HappyAgentAutomatonLinks) => ReactNode;
}) {
    const placeStore = props.place;
    const place = useSyncExternalStore(placeStore.subscribe, placeStore.get, placeStore.get);
    const workspace = useSyncExternalStore(
        reactFrameSubscribe(props.workspace),
        props.workspace.get,
        props.workspace.get,
    );
    const titlesStore = props.artifacts?.titles() ?? artifactTitlesStoreNoop;
    const titles = useSyncExternalStore(titlesStore.subscribe, titlesStore.get, titlesStore.get);
    const agentTitlesStore = props.workspace.agentTitles();
    const agentTitles = useSyncExternalStore(
        agentTitlesStore.subscribe,
        agentTitlesStore.get,
        agentTitlesStore.get,
    );
    const peopleStore = props.artifacts?.people();
    const listed = messageReferenceEntities(workspace.list);
    /**
     * Where the chat's agent works, which a path it names is read against.
     * Read when a link is followed, not from the snapshot: the canvas cards
     * keep their handlers, and so are not drawn again, while the chat streams.
     */
    const cwdNow = (): string | undefined => {
        const conversation = props.workspace.get().conversation;
        return conversation.type === "ready" &&
            conversation.value.conversationId === props.location.sessionId &&
            conversation.value.session.type === "ready"
            ? conversation.value.session.value.cwd
            : undefined;
    };
    const ownGroupId = props.location.groupId as HappyAgentGroupId;
    /** What a link names, as the peek shows it; nothing for what does not peek. */
    const targetOf = (link: PeekLink): HappyAgentPeekTarget | undefined => {
        const selection = (range: HappyAgentFileLineRange | undefined) =>
            range === undefined ? {} : { selection: range };
        if (link.kind === "reference") {
            const reference = link.reference;
            if (reference.kind === "artifact")
                return props.artifacts === undefined
                    ? undefined
                    : peekArtifact(reference.id as HappyAgentArtifactId, reference.version);
            if (reference.kind !== "agent") return undefined;
            const agentId = reference.id as HappyAgentSessionId;
            const read = agentTitles.get(agentId);
            const groupId =
                (listed.agents.get(agentId)?.groupId as HappyAgentGroupId | undefined) ??
                (read?.type === "ready" ? (read.workspaceId as HappyAgentGroupId) : undefined);
            return groupId === undefined ? undefined : { kind: "chat", groupId, agentId };
        }
        if (link.kind === "fileLink") {
            const target = link.link.target;
            const groupId =
                target.type === "workspace"
                    ? (target.workspaceId as HappyAgentGroupId)
                    : target.agentId === props.location.sessionId
                      ? ownGroupId
                      : (listed.agents.get(target.agentId)?.groupId as
                            | HappyAgentGroupId
                            | undefined);
            return groupId === undefined
                ? undefined
                : {
                      kind: "file",
                      groupId,
                      path: link.link.path,
                      view: fileTabKind(link.link.path),
                      ...selection(link.link.selection),
                  };
        }
        const path = workspacePathRelative(link.path, cwdNow());
        return {
            kind: "file",
            groupId: ownGroupId,
            path,
            view: fileTabKind(path),
            ...selection(link.selection),
        };
    };
    /** Opens the thing for good, leaving the automaton; a file has nowhere else to go. */
    const mainOf = (target: HappyAgentPeekTarget): (() => void) | undefined => {
        if (target.kind === "chat")
            return () => {
                placeStore.peekKeep("main");
                props.onChatMain(target.groupId, target.agentId);
            };
        const onArtifactMain = props.onArtifactMain;
        if (target.kind === "artifact" && onArtifactMain)
            return () => {
                placeStore.peekKeep("main");
                onArtifactMain(target.artifactId);
            };
        return undefined;
    };
    const open = (link: PeekLink): boolean => {
        const target = targetOf(link);
        if (target === undefined) return false;
        placeStore.peekOpen(target);
        return true;
    };
    const peekLinks: PeekLinks = {
        offer: (link) => {
            const target = targetOf(link);
            return target === undefined
                ? undefined
                : { split: false, main: mainOf(target) !== undefined };
        },
        open: (link, how) => {
            const target = targetOf(link);
            if (target === undefined) return;
            const main = how === "main" ? mainOf(target) : undefined;
            if (main) main();
            else placeStore.peekOpen(target);
        },
    };
    // Inside the peek, what a document or a transcript links to shows in its
    // place; anything else opens as it does in the chat.
    const entities = messageReferencesCreate({
        onSpaceOpen: use(SpaceOpenContext)?.openInChat,
        instanceId: props.instanceId,
        webOrigin: props.webOrigin,
        titles,
        titlesStore,
        ...(peopleStore ? { people: peopleStore } : {}),
        agentTitles: agentTitlesStore,
        onAgentNoAccess: () => props.workspace.agentNoAccessShow(),
        entities: listed,
        onGroupOpen: (groupId, agentId) => {
            if (agentId !== undefined)
                placeStore.peekOpen({
                    kind: "chat",
                    groupId,
                    agentId: agentId as HappyAgentSessionId,
                });
        },
        ...(props.artifacts
            ? {
                  onArtifactOpen: (artifactId: HappyAgentArtifactId, version?: number) =>
                      placeStore.peekOpen(peekArtifact(artifactId, version)),
              }
            : {}),
    });
    const fileLinkOpen = (link: HappyAgentFileLink) => {
        open({ kind: "fileLink", link });
    };
    // A card's link to something the peek shows opens there; any other goes
    // where the same link on a chat's card goes.
    const genUiAction: GenUiActionHandler = async (_elementKey, action) => {
        if (action.type === "copy") {
            await navigator.clipboard.writeText(action.text);
            return;
        }
        if (action.type !== "open") return;
        const file = messageFileLinkFromHref(action.url, entities);
        const reference =
            file === undefined ? messageReferenceFromHref(action.url, entities) : undefined;
        const opened =
            file !== undefined
                ? open({ kind: "fileLink", link: file })
                : reference !== undefined
                  ? open({ kind: "reference", reference })
                  : false;
        if (!opened) props.linkOpen(action.url);
    };
    const links: HappyAgentAutomatonLinks = {
        entities,
        fileLinkOpen,
        genUi: { onAction: genUiAction, supported: AUTOMATON_GEN_UI_ACTIONS },
        open,
    };
    const chrome: PaneHeaderChrome = { layout: "lone" };
    const content = (target: HappyAgentPeekTarget): ReactNode => {
        if (target.kind === "chat")
            return (
                <HappyAgentTaskChatView
                    agentId={target.agentId}
                    artifactOpen={(artifactId, version) =>
                        placeStore.peekOpen(peekArtifact(artifactId, version))
                    }
                    externalOpen={props.onExternalLinkOpen}
                    workspace={props.workspace}
                />
            );
        if (target.kind === "file")
            return (
                <HappyAgentTaskFileView
                    body={(file) => (
                        <HappyAgentFileBody
                            appearance={props.appearance}
                            comments={NO_FILE_COMMENTS}
                            entities={entities}
                            file={file}
                            happyAgentOnline={props.happyAgentOnline}
                            {...(props.htmlPreview ? { htmlPreview: props.htmlPreview } : {})}
                            {...(props.mediaWindow ? { mediaWindow: props.mediaWindow } : {})}
                            mode={workspace.fileViewMode}
                            onMainFileOpen={(path, view, selection) =>
                                placeStore.peekOpen({
                                    kind: "file",
                                    groupId: file.groupId,
                                    path,
                                    view,
                                    ...(selection === undefined ? {} : { selection }),
                                })
                            }
                            onTaskFileLinkOpen={(link) => open({ kind: "fileLink", link })}
                            pane={chrome}
                            tabNamed
                            workspace={props.workspace}
                            wrap={workspace.fileViewWrap}
                            writeRefusal={peekReadOnly()}
                        />
                    )}
                    files={workspace.fileTabs}
                    groupId={target.groupId}
                    pane={chrome}
                    path={target.path}
                    view={target.view}
                    workspace={props.workspace}
                />
            );
        return props.artifacts ? (
            <HappyAgentTaskArtifactView
                artifactId={target.artifactId}
                artifacts={props.artifacts}
                {...(props.artifactPage ? { artifactPage: props.artifactPage } : {})}
                {...(props.artifactLive ? { artifactLive: props.artifactLive } : {})}
                entities={entities}
                onFileLinkOpen={fileLinkOpen}
                onVersionChange={(version) =>
                    placeStore.peekOpen(peekArtifact(target.artifactId, version))
                }
                pane={chrome}
                places={props.places}
                version={target.version ?? null}
                viewerId={`automaton-peek:${props.location.sessionId}`}
            />
        ) : null;
    };
    /** What the thing is called, for the sheet's name. */
    const label = (target: HappyAgentPeekTarget): string => {
        if (target.kind === "file") return target.path.split("/").at(-1) ?? target.path;
        if (target.kind === "chat") {
            const read = agentTitles.get(target.agentId);
            return (
                listed.agents.get(target.agentId)?.label ??
                (read?.type === "ready" ? read.title : undefined) ??
                t().app.palette.chat
            );
        }
        const held = titles.get(target.artifactId);
        if (held?.type === "ready") return held.title.trim() || t().app.references.untitledArtifact;
        return artifactTabLabelOf(titles, titlesStore, target.artifactId);
    };
    const peek = place.peek;
    const main = peek === undefined ? undefined : mainOf(peek.target);
    return (
        <PeekLinksContext value={peekLinks}>
            {props.children(links)}
            {peek === undefined ? null : (
                <PeekSheet
                    cover="window"
                    label={label(peek.target)}
                    onClose={() => placeStore.peekClose()}
                    {...(main ? { onMain: main } : {})}
                >
                    <PeekLinksContext value={peekLinks}>{content(peek.target)}</PeekLinksContext>
                </PeekSheet>
            )}
        </PeekLinksContext>
    );
}

/** A peek shows no review notes. */
const NO_FILE_COMMENTS: readonly HappyAgentFileComment[] = [];

/**
 * A web page as a shared tab of a task, reached through the network of the
 * agent the tab names. Where it has navigated since is this viewer's own and
 * is not written back.
 */
function HappyAgentTaskBrowserView(props: {
    readonly url: string;
    readonly workspaceId: HappyAgentGroupId;
    readonly agentId: HappyAgentSessionId;
    readonly browserContent?: BrowserContentRenderer;
    readonly browserConnectionId: string | null;
    readonly unavailable?: string;
    /** Where the agent browses from, which the page's bar names. */
    readonly context?: BrowserContext;
    readonly onExternalOpen: (url: string) => void;
}) {
    const browserContent = props.browserContent;
    return (
        <BrowserPanel
            active
            capture={PAGE_CAPTURE_SAVE}
            {...(props.context === undefined ? {} : { context: props.context })}
            initialUrl={props.url}
            onExternalOpen={props.onExternalOpen}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
            renderContent={
                browserContent
                    ? (browserProps) =>
                          browserContent({
                              ...browserProps,
                              target: {
                                  connectionId: props.browserConnectionId,
                                  workspaceId: props.workspaceId,
                                  agentId: props.agentId,
                              },
                          })
                    : undefined
            }
        />
    );
}

/** What a tab's body needs besides the tab, the same in either strip. */
type HappyAgentToolBodyContext = {
    /** Opens a web page in the machine's browser. */
    readonly externalOpen: (url: string) => void;
    readonly store: HappyAgentPanelStore;
    /**
     * The pages kept live, which owns every guest: a page let go with the
     * workspace's other views is closed, and opens again where it was.
     */
    readonly browsersLive: HappyAgentBrowsersLiveStore;
    readonly browserContent?: BrowserContentRenderer;
    readonly browserConnectionId: string | null;
    /** What a page that has not been anywhere offers instead of itself. */
    readonly browserStart?: (tabId: HappyAgentPanelTabId) => BrowserPanelProps["start"];
    /** Where the conversation's agent browses from, which its pages' bars name. */
    readonly browserComputer?: BrowserContext;
    /** Opens Settings › Browser, from the gear on a browser tab. */
    readonly browserSettingsOpen?: () => void;
    /** Where a screenshot or recording of a page goes; absent, it is saved to disk. */
    readonly pageCapture?: BrowserPanelProps["capture"];
    /** The header a page's tab stands under when it is its pane's one row. */
    /** Owning Happy Agent availability applied to retained terminal tabs. */
    readonly happyAgentAvailability?: "reconnecting" | "unavailable";
    readonly happyAgentAvailabilityReason?: string;
};

/**
 * Screenshots and recordings of a page beside a conversation are attached to
 * that conversation's draft, the way a picked file is.
 */
function conversationPageCapture(
    workspace: Pick<HappyAgentWorkspaceStore, "composerAttachmentsAdd">,
): NonNullable<BrowserPanelProps["capture"]> {
    return {
        destination: t().app.view.forTheChat,
        onCaptured: (file) => workspace.composerAttachmentsAdd([file], "captured"),
    };
}

/** Away from a conversation, a screenshot or recording is saved to the reader's machine. */
const PAGE_CAPTURE_SAVE: NonNullable<BrowserPanelProps["capture"]> = {
    onCaptured: (file) => {
        void fileDownload(file.name, { type: "blob", blob: file }).catch(() => undefined);
    },
};

/** What a local tab's bar says about where its pages are browsed from. */
function browserLocalContext(): BrowserContext {
    return {
        kind: "local",
        label: t().app.welcome.local,
        description: t().app.browser.localDescription,
    };
}

/**
 * One tab's body: its page, its terminal, or the chat it reads. An artifact
 * tab is drawn by the main content itself, which reads its artifact for it.
 */
function happyAgentToolTabBody(
    tab: HappyAgentPanelTabSnapshot,
    context: HappyAgentToolBodyContext,
): ReactNode {
    if (tab.kind === "browser")
        return (
            <BrowserPanel
                active
                initialUrl={tab.url}
                // A reopened page is a new page, on the address the
                // tab last committed, with a guest of its own.
                key={`${tab.id}:${String(tab.reopenings)}`}
                {...(tab.local
                    ? { context: browserLocalContext() }
                    : context.browserComputer === undefined
                      ? {}
                      : { context: context.browserComputer })}
                onExternalOpen={context.externalOpen}
                capture={context.pageCapture ?? PAGE_CAPTURE_SAVE}
                {...(tab.closed === undefined ? {} : { closed: browserClosureOf(tab.closed) })}
                onLocationChange={(url) => context.store.browserUpdate(tab.id, { url })}
                onTitleChange={(title) => context.store.browserUpdate(tab.id, { title })}
                {...(tab.artifactId === undefined ? {} : { inspectable: true })}
                {...(context.browserStart ? { start: context.browserStart(tab.id) } : {})}
                {...(context.browserSettingsOpen
                    ? { onSettingsOpen: context.browserSettingsOpen }
                    : {})}
                {...(context.happyAgentAvailability === undefined
                    ? {}
                    : {
                          unavailable:
                              context.happyAgentAvailabilityReason ?? t().app.view.browserPaused,
                      })}
                renderContent={
                    context.browserContent
                        ? (browserProps) =>
                              tab.artifactId !== undefined && tab.networkId !== undefined
                                  ? // A live artifact's page: only its own
                                    // restricted proxy, in its own profile,
                                    // on the network it was made on. A page
                                    // it opens is not given a workspace tab.
                                    context.browserContent!({
                                        ...browserProps,
                                        retention: { id: tab.id, owner: context.browsersLive },
                                        browserRefused: (refusal) =>
                                            context.store.browserTunnelRefused(tab.id, refusal),
                                        target: {
                                            connectionId: context.browserConnectionId,
                                            artifactId: tab.artifactId,
                                            networkId: tab.networkId,
                                            recovery: {
                                                workspaceId: tab.workspaceId,
                                                agentId: tab.agentId,
                                            },
                                        },
                                    })
                                  : tab.local
                                    ? // The person's own profile: on no
                                      // network, so nothing to bind, and no
                                      // compute to refuse it. A page it
                                      // opens stays in it, beside it, even
                                      // at a loopback address.
                                      context.browserContent!({
                                          ...browserProps,
                                          retention: { id: tab.id, owner: context.browsersLive },
                                          target: { local: true },
                                          browserPopupRequested: (url) =>
                                              context.store.browserLocalPopupAdd(
                                                  url,
                                                  tab.workspaceId,
                                                  tab.agentId,
                                              ),
                                      })
                                    : context.browserContent!({
                                          ...browserProps,
                                          retention: { id: tab.id, owner: context.browsersLive },
                                          target: {
                                              connectionId: context.browserConnectionId,
                                              workspaceId: tab.workspaceId,
                                              agentId: tab.agentId,
                                              ...(tab.networkId === undefined
                                                  ? {}
                                                  : { networkId: tab.networkId }),
                                          },
                                          browserRefused: (refusal) =>
                                              context.store.browserTunnelRefused(tab.id, refusal),
                                          browserNetworkResolved: (networkId) =>
                                              context.store.browserNetworkBind(
                                                  tab.id,
                                                  networkId as HappyAgentBrowserNetworkId,
                                              ),
                                          // A page's popup opens beside it, on
                                          // its own agent and network.
                                          browserPopupRequested: (url) => {
                                              const networkId = context.store
                                                  .get()
                                                  .browserTabs.find(
                                                      (browser) => browser.id === tab.id,
                                                  )?.networkId;
                                              if (networkId === undefined) return;
                                              context.store.browserPopupAdd(
                                                  url,
                                                  tab.workspaceId,
                                                  tab.agentId,
                                                  networkId,
                                              );
                                          },
                                      })
                        : undefined
                }
            />
        );
    if (tab.kind === "chat")
        return (
            <HappyAgentPanelChatSurface
                artifactOpen={context.store.artifactViewOpen}
                chat={context.store.chat(tab.id)}
                externalOpen={context.externalOpen}
            />
        );
    if (tab.kind === "terminal")
        return (
            <HappyAgentTerminalTab
                store={context.store}
                tabId={tab.id}
                {...(context.happyAgentAvailability === undefined
                    ? {}
                    : {
                          happyAgentAvailability: context.happyAgentAvailability,
                          ...(context.happyAgentAvailabilityReason === undefined
                              ? {}
                              : {
                                    happyAgentAvailabilityReason:
                                        context.happyAgentAvailabilityReason,
                                }),
                      })}
            />
        );
    return null;
}

/**
 * The side panel's tabs, each in a view of its own, living and let go with
 * the workspace's other views: the one in front is drawn, and the ones kept
 * behind it stay as they were left until they are shown again or let go.
 */
function HappyAgentPanelToolViews(props: {
    /** The panel's tabs of the open group. */
    tabs: readonly HappyAgentPanelTabSnapshot[];
    /** The panel's selection; a tab among `tabs`, or a view that is not one. */
    activeId: string;
    /**
     * The group's artifact tab, while it is open: one per group, read through
     * that group's own viewer, so it lives and is let go like the tabs.
     */
    artifact?: {
        readonly groupId: HappyAgentGroupId;
        readonly view: HappyAgentPanelArtifactView;
        readonly artifacts: HappyAgentArtifacts;
        readonly content: ReactNode;
    };
    context: HappyAgentToolBodyContext;
    workspace: HappyAgentWorkspaceStore;
}) {
    const { workspace } = props;
    const kept = useSyncExternalStore(
        reactFrameSubscribe(workspace.conversationsRetained),
        workspace.conversationsRetained.get,
        workspace.conversationsRetained.get,
    );
    // Stable for the workspace's lifetime, for the same reason as the main content's.
    const viewHide = useCallback(
        (id: string, elements: number) => {
            const groupId = panelArtifactViewGroups.get(id);
            if (groupId !== undefined) workspace.panelArtifactViewSizeUpdate(groupId, elements);
            else workspace.tabViewSizeUpdate(id as HappyAgentPanelTabId, elements);
        },
        [workspace],
    );
    const artifact = props.artifact;
    const artifactShown = artifact !== undefined && props.activeId === "artifact";
    const artifactReady = useArtifactViewerReady(
        artifactShown
            ? artifact.artifacts.tabViewer(panelArtifactViewId(artifact.groupId))
            : undefined,
        artifact?.view.artifactId,
        artifact?.view.version,
    );
    const active = props.tabs.find((tab) => tab.id === props.activeId);
    const views = [
        ...(artifactShown
            ? [
                  {
                      id: panelArtifactViewId(artifact.groupId),
                      content: artifact.content,
                      ready: artifactReady,
                  },
              ]
            : []),
        ...kept.panelArtifactGroupIds
            .filter((groupId) => !artifactShown || groupId !== artifact.groupId)
            .map((groupId) => ({ id: panelArtifactViewId(groupId) })),
        ...(active
            ? [{ id: active.id, content: happyAgentToolTabBody(active, props.context) }]
            : []),
        ...kept.panelTabIds
            .filter((tabId) => tabId !== active?.id)
            .map((tabId) => {
                const tab = props.tabs.find((candidate) => candidate.id === tabId);
                // A kept view first drawn out of sight is drawn from this once.
                return tab
                    ? { id: tabId, content: happyAgentToolTabBody(tab, props.context) }
                    : { id: tabId };
            }),
    ];
    const activeId = artifactShown ? panelArtifactViewId(artifact.groupId) : active?.id;
    return (
        <RetainedViews
            {...(activeId === undefined ? {} : { activeId })}
            onViewHide={viewHide}
            views={views}
        />
    );
}

/**
 * The view, and the viewer, of one group's side panel artifact tab. The tab
 * has no id of its own — each group's panel has exactly one — so it is named
 * by its group, as no tab or conversation can be.
 */
function panelArtifactViewId(groupId: HappyAgentGroupId): string {
    const id = `panel-artifact:${groupId}`;
    panelArtifactViewGroups.set(id, groupId);
    return id;
}
const panelArtifactViewGroups = new Map<string, HappyAgentGroupId>();

function HappyAgentTerminalTab(props: {
    store: HappyAgentPanelStore;
    tabId: HappyAgentPanelTabId;
    happyAgentAvailability?: "reconnecting" | "unavailable";
    happyAgentAvailabilityReason?: string;
}) {
    const terminal: HappyAgentTerminalStore | undefined = props.store.terminal(props.tabId);
    if (!terminal)
        return (
            <EmptyState
                description={t().app.view.terminalGone}
                icon="terminal"
                size="panel"
                title={t().app.view.terminalClosed}
            />
        );
    return (
        <HappyAgentTerminalScreen
            terminal={terminal}
            {...(props.happyAgentAvailability === undefined
                ? {}
                : {
                      happyAgentAvailability: props.happyAgentAvailability,
                      ...(props.happyAgentAvailabilityReason === undefined
                          ? {}
                          : { happyAgentAvailabilityReason: props.happyAgentAvailabilityReason }),
                  })}
        />
    );
}

/** The subscribed half of a terminal tab, split out so the store is non-optional. */
function HappyAgentTerminalScreen(props: {
    terminal: HappyAgentTerminalStore;
    happyAgentAvailability?: "reconnecting" | "unavailable";
    happyAgentAvailabilityReason?: string;
}) {
    const { terminal } = props;
    const snapshot = useSyncExternalStore(terminal.subscribe, terminal.get, terminal.get);
    return (
        <TerminalPanel
            colorScheme={snapshot.colorScheme}
            exitCode={snapshot.exitCode}
            {...(snapshot.grid ? { grid: snapshot.grid } : {})}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            onInput={(data) => terminal.terminalWrite(data)}
            onOpenLink={openExternalLink}
            onReconnect={() => terminal.terminalReconnect()}
            onResize={(cols, rows) => terminal.terminalResize(cols, rows)}
            {...(props.happyAgentAvailability === undefined
                ? {}
                : {
                      happyAgentAvailability: props.happyAgentAvailability,
                      ...(props.happyAgentAvailabilityReason === undefined
                          ? {}
                          : { happyAgentAvailabilityReason: props.happyAgentAvailabilityReason }),
                  })}
            status={snapshot.status}
        />
    );
}

/** The chip's words for a compute binding: its name, or a short ID when the server sent none. */
/** What a browser tab closed for its agent's compute says in place of its page. */
function browserClosureOf(closure: HappyAgentBrowserClosure): BrowserClosure {
    return closure === "computeDetached"
        ? {
              title: t().app.view.computeDisconnected,
              description: t().app.browser.computeDetached,
          }
        : {
              title: t().app.view.computerOffline,
              description: t().app.browser.computerOffline,
          };
}

/**
 * The bar's words for where an agent's pages are browsed from: the computer it
 * runs on. An agent with no computer of its own names none.
 */
function browserComputerContextOf(
    compute: HappyAgentCompute | undefined,
): BrowserContext | undefined {
    if (compute === undefined || compute.kind === "none") return undefined;
    const label = compute.label ?? compute.computerId.slice(0, 8);
    return {
        kind: "computer",
        label,
        description: t().app.browser.computerDescription({ name: label }),
    };
}

function activityComputeOf(compute: HappyAgentCompute): HappyAgentActivityCompute {
    if (compute.kind === "none") return { kind: "none" };
    return {
        kind: "computer",
        label: compute.label ?? compute.computerId.slice(0, 8),
        ...(compute.online === undefined ? {} : { online: compute.online }),
    };
}
