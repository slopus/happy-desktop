import "./styles.css";
export { DitherChart, type DitherChartProps } from "./dither/DitherChart";
export { DitherSparkline } from "./dither/DitherSparkline";
export type { DitherSeries, DitherPoint, DitherColor } from "./dither/ditherTypes";
export {
    HappyAgentSystemMonitorProcessesPanel,
    type HappyAgentSystemMonitorProcessesPanelProps,
} from "./pages/surfaces/HappyAgentSystemMonitorProcessesPanel";

export { happyLogoBlackUrl, happyLogoWhiteUrl } from "./assets";
export { themeFontsLoad } from "./themeFonts";
export {
    ChangedFileDiff,
    changedFileDiffModeResolve,
    changedFileDiffModesOffered,
    type ChangedFileDiffMode,
    type ChangedFileDiffComment,
    type ChangedFileDiffCommentDraft,
    type ChangedFileDiffCommentSide,
    type ChangedFileDiffProps,
} from "./ChangedFileDiff";
export {
    ReviewComment,
    reviewCommentPlace,
    type ReviewCommentProps,
    type ReviewCommentSide,
} from "./ReviewComment";
export {
    ReviewStream,
    type ReviewStreamComment,
    type ReviewStreamCommentDraft,
    type ReviewStreamFile,
    type ReviewStreamProps,
    type ReviewStreamSingleFile,
} from "./ReviewStream";
export { GptLiveSettings, type GptLiveSettingsProps } from "./GptLiveSettings";
export {
    GptLiveVoiceSettings,
    type GptLiveVoiceSettingsProps,
    type GptLiveVoiceSpeed,
} from "./GptLiveVoiceSettings";
export { GptLivePhone, type GptLivePhoneProps, type GptLivePhoneStatus } from "./GptLivePhone";
export { GptLiveCallBar, type GptLiveCallBarProps, type GptLiveCallLevels } from "./GptLiveCallBar";
export {
    HappyCallBar,
    HappyCallControls,
    HappyCallDock,
    type HappyCallBarProps,
    type HappyCallControlsProps,
    type HappyCallPerson,
} from "./HappyCallBar";
export { HappyCallButton, type HappyCallButtonProps } from "./HappyCallButton";
export {
    HappyCallCard,
    HappyCallCardSection,
    HappyCallFaces,
    HappyCallGlyph,
    HappyCallSlot,
    type HappyCallCardProps,
    type HappyCallTone,
} from "./HappyCallCard";
export {
    HappyCallMicrophoneNotice,
    type HappyCallMicrophoneNoticeProps,
} from "./HappyCallMicrophoneNotice";
export { HappyCallIncoming, type HappyCallIncomingProps } from "./HappyCallIncoming";
export { HappyCallJoinBanner, type HappyCallJoinBannerProps } from "./HappyCallJoinBanner";
export { happyCallRecordedNotice, HappyCallRecordingBadge } from "./HappyCallRecordingBadge";
export {
    HappyCallEntryCard,
    HappyCallRow,
    HappyCallRowActionsContext,
    type HappyCallEntryCardProps,
    type HappyCallRowActions,
    type HappyCallRowPlayback,
    type HappyCallRowProps,
} from "./HappyCallRow";
export {
    ChatAttachmentsList,
    type ChatAttachmentPreview,
    type ChatAttachmentRow,
    type ChatAttachmentsListProps,
} from "./ChatAttachmentsList";
export { CompactActivityRow, type CompactActivityRowProps } from "./CompactActivityRow";
export { compactCount } from "./countText";
export { CodeBlock, codeBlockLanguage, type CodeBlockProps } from "./CodeBlock";
export { CodeEditor, type CodeEditorProps, type CodeEditorReveal } from "./CodeEditor";
export {
    ScrollArea,
    type ScrollAreaProps,
    type ScrollbarAxes,
    type ScrollbarAxis,
} from "./Scrollbar";
export { CodeHighlightWorkers } from "./CodeHighlightWorkers";
export { SplashScreen, type SplashScreenProps } from "./SplashScreen";
export { SplashCover, type SplashCoverProps } from "./SplashCover";
export {
    NightSkyShader,
    type NightSkyShaderMotion,
    type NightSkyShaderProps,
} from "./NightSkyShader";
export {
    AGENT_WORKING_STATUS_ROW_HEIGHT,
    AgentWorkingStatus,
    type AgentWaitStatus,
    type AgentWorkingPhase,
    type AgentWorkingStatusProps,
} from "./AgentWorkingStatus";
export {
    TurnDuration,
    TurnSummary,
    TurnSummaryAction,
    type TurnDurationProps,
    type TurnSummaryProps,
} from "./TurnSummary";
export { Tooltip, type TooltipAlign, type TooltipPlacement, type TooltipProps } from "./Tooltip";
export { CopyButton, type CopyButtonProps } from "./CopyButton";
export {
    windowCaptionGroundGet,
    windowCaptionGroundSubscribe,
    type WindowCaptionGround,
} from "./windowCaption";
export { ScrollingText, type ScrollingTextProps } from "./ScrollingText";
export { TypedText, type TypedTextProps } from "./TypedText";
export { ArrivingText, type ArrivingTextProps } from "./ArrivingText";
export {
    ConversationComputeEvent,
    type ConversationComputeEventProps,
} from "./ConversationComputeEvent";
export { ConversationErrorCard, type ConversationErrorCardProps } from "./ConversationErrorCard";
export { AgentDesk, type AgentDeskProps, type DeskListItem, type DeskRun } from "./AgentDesk";
export {
    AgentTracePanel,
    type AgentTracePanelEntry,
    type AgentTracePanelProps,
    type AgentTracePanelStatus,
} from "./AgentTracePanel";
export {
    AgentTraceRow,
    type AgentTraceRowKind,
    type AgentTraceRowProps,
    type AgentTraceRowStatus,
} from "./AgentTraceRow";
export {
    AgentRunCard,
    type AgentRun,
    type AgentRunAction,
    type AgentRunCardProps,
    type AgentRunStatus,
    type AgentRunStep,
} from "./AgentRunCard";
export {
    ApprovalCard,
    type ApprovalCardProps,
    type ApprovalRequest,
    type ApprovalResolution,
} from "./ApprovalCard";
export { AppShell, APP_SHELL_SIDEBAR_SHORTCUT, type AppShellProps } from "./AppShell";
export {
    Avatar,
    type AvatarProps,
    type AvatarSize,
    type AvatarTint,
    type AvatarType,
    type ToneName,
} from "./Avatar";
export {
    ConversationPersonTitle,
    type ConversationPersonTitleProps,
} from "./ConversationPersonTitle";
export { lastSeenText, presenceText } from "./presenceText";
export {
    ViewerStack,
    type ViewerStackPerson,
    type ViewerStackProps,
    type ViewerStackTier,
} from "./ViewerStack";
export {
    RepositoryStack,
    type RepositoryStackCheckout,
    type RepositoryStackEntry,
    type RepositoryStackProps,
} from "./RepositoryStack";
export {
    AVATAR_PLACEHOLDER_COUNT,
    AvatarPlaceholder,
    avatarPlaceholderIndex,
    AvatarsAnimatedContext,
    type AvatarPlaceholderProps,
} from "./AvatarPlaceholder";
export {
    avatarShaderRendererStats,
    type AvatarShaderRendererStats,
} from "./avatarShader/avatarShaderRenderer";
export { type ImageMark } from "./imageMark";
export { AutomatedTag, type AutomatedTagProps } from "./AutomatedTag";
export {
    Badge,
    type BadgeProps,
    type BadgeVariant,
    CountBadge,
    type CountBadgeProps,
    KeyCap,
    type KeyCapProps,
    ReactionChip,
    type ReactionChipProps,
} from "./Badge";
export { Box, type BoxProps } from "./Box";
export { IconTile, type IconTileProps, type IconTileSize, type IconTileTone } from "./IconTile";
export { DevBuildMenu, type DevBuildMenuProps } from "./DevBuildMenu";
export {
    LivePerformanceIndicator,
    type LivePerformanceSnapshot,
    type LivePerformanceStore,
} from "./LivePerformanceIndicator";
export { Button, type ButtonProps, type ButtonSize, type ButtonVariant } from "./Button";
export { QRCode, type QRCodeMark, type QRCodeProps } from "./QRCode";
export { PanelHeader, type PanelHeaderProps } from "./PanelHeader";
export { AudienceToggle, type AudienceToggleProps, type AudienceValue } from "./AudienceToggle";
export {
    ComposerLinksHomeContext,
    Composer,
    type ComposerAttachmentsOrigin,
    type ComposerDensity,
    composerTypingFocusAtEnd,
    type ComposerProps,
    ContextChips,
    type ContextChipsProps,
    type ContextItem,
    type ContextKind,
    type Mentionable,
    MentionPicker,
    type MentionPickerProps,
} from "./Composer";
export type { ComposerLinksHome } from "./composerDraft";
export {
    type ComposerAttachmentPreview,
    type ComposerAttachmentPreviewKind,
    ComposerAttachmentPreviews,
    type ComposerAttachmentPreviewsProps,
} from "./ComposerAttachmentPreviews";
export {
    HappyAgentServerDefaultModelSettings,
    type HappyAgentServerDefaultModelSettingsProps,
} from "./pages/settings/HappyAgentServerDefaultModelSettings";
export {
    ComposerModelControl,
    type ComposerModelAccount,
    type ComposerModelAccountUsage,
    type ComposerModelPoolMember,
    type ComposerModelChoice,
    type ComposerModelControlPreview,
    type ComposerModelControlProps,
    type ComposerModelEffort,
    type ComposerModelPin,
    type ComposerModelSelection,
    type ComposerModelService,
    type ComposerModelServicePool,
    type ComposerModelUsage,
    type ComposerModelUsageWatch,
    type ComposerModelUsageWindow,
} from "./ComposerModelControl";
export {
    happyAgentComposerModelControlProps,
    happyAgentComposerModelCloudProject,
    type HappyAgentComposerModelCloudAccount,
    type HappyAgentComposerModelCloudFeed,
    type HappyAgentComposerModelCloudUsage,
    type HappyAgentComposerModelPins,
    happyAgentComposerModelUsageProject,
    happyAgentComposerModelUsageWatch,
} from "./happyAgentComposerModelControl";
export { happyAgentCloudAccountNoticeText } from "./happyAgentCloudAccountNotice";
export type {
    ConversationSwitchSource,
    ConversationSwitchTarget,
} from "./conversationSwitchTargets";
export {
    DiffSnippet,
    type DiffLine,
    type DiffLineKind,
    type DiffSnippetProps,
} from "./DiffSnippet";
export { ToolCallPreview, type ToolCallPreviewProps } from "./ToolCallPreview";
export type { Dimension } from "./dimensions";
export {
    FileTree,
    FileTreeFamilyIcon,
    fileTreeFamily,
    type FileTreeCheckout,
    type FileTreeFamily,
    type FileTreeGitStatus,
    type FileTreeNode,
    type FileTreeProps,
    type FileTreeSelectModifiers,
} from "./FileTree";
export {
    FileBrowser,
    type FileBrowserLayout,
    type FileBrowserProps,
    type FileBrowserScope,
} from "./FileBrowser";
export { FilePathLabel, type FilePathLabelProps } from "./FilePathLabel";
export {
    FilePreview,
    filePreviewKind,
    type FilePreviewContent,
    type FilePreviewKind,
    type FilePreviewProps,
} from "./FilePreview";
export {
    ImageViewer,
    type ImageViewerContent,
    type ImageViewerLoadedImage,
    type ImageViewerProps,
} from "./ImageViewer";
export { InfiniteCanvas, type InfiniteCanvasProps } from "./InfiniteCanvas";
export { CANVAS_GRID_UNIT } from "./canvasGrid";
export { VideoViewer, type VideoViewerContent, type VideoViewerProps } from "./VideoViewer";
export { ModelViewer, type ModelViewerContent, type ModelViewerProps } from "./ModelViewer";
export {
    modelFormat,
    modelFormatOf,
    type ModelCompanions,
    type ModelFormat,
} from "./modelViewer/modelFormat";
export { FileEditor, type FileEditorProps } from "./FileEditor";
export {
    CLOSE_SHORTCUT,
    commandShortcut,
    commandShortcutMatches,
    windowShortcutBlocked,
    type CommandShortcut,
    type KeyboardShortcut,
} from "./keyboardShortcut";
export { WindowShortcuts, type WindowShortcutAction } from "./WindowShortcuts";
export { PeekSheet } from "./PeekSheet";
export { MovableView, MovableViewsHost, useMovableViewArriving } from "./MovableView";
export { movableViewFollow, MovableViewsContext, type MovableViews } from "./movableViews";
export { peekByDefault, PeekLinksContext, type PeekLink, type PeekLinks } from "./peekLinks";
export type { HtmlPreviewFailure, HtmlPreviewProps, HtmlPreviewRenderer } from "./htmlPreview";
export {
    ARTIFACT_CARD_COVER_HEIGHT,
    artifactCardHeight,
    INLINE_PAGE_MAX_HEIGHT,
    INLINE_PAGE_TITLE_HEIGHT,
    inlinePageHeight,
    type InlinePageFit,
    type InlinePageGeometry,
    type InlinePagePlacement,
    type InlinePageRender,
} from "./inlinePageFit";
export {
    artifactPageAppCloseWaitScript,
    artifactPageAppModeScript,
    artifactPageHostObserve,
    artifactPageHostStyle,
    artifactPagePictureRead,
    artifactPagePictureStyle,
    artifactPagePictureWaitScript,
    artifactPageScheme,
    type ArtifactPagePicture,
    type ArtifactPagePlacement,
} from "./artifactPageHost";
export { InlinePage, type InlinePageProps } from "./InlinePage";
export {
    ConversationArtifactCard,
    type ConversationArtifactCardModel,
    type ConversationArtifactCardPreview,
    type ConversationArtifactCardProps,
} from "./ConversationArtifactCard";
export type { ConversationInlinePages } from "./conversationInlinePages";
export type { MediaWindowOpener, MediaWindowRequest } from "./mediaWindow";
export { HtmlPreviewFrame, type HtmlPreviewFrameProps } from "./HtmlPreviewFrame";
export { HtmlPreviewError, type HtmlPreviewErrorProps } from "./HtmlPreviewError";
export {
    MarkdownDocument,
    markdownDocumentLinkPath,
    markdownDocumentLinkTarget,
    type MarkdownDocumentProps,
    type MarkdownDocumentReferences,
} from "./MarkdownDocument";
export { MarkdownDiff, type MarkdownDiffProps } from "./MarkdownDiff";
export {
    markdownDiffCompute,
    type MarkdownDiffModel,
    type MarkdownDiffBlock,
    type MarkdownDiffBlockquote,
    type MarkdownDiffChange,
    type MarkdownDiffCode,
    type MarkdownDiffCodeLine,
    type MarkdownDiffHeading,
    type MarkdownDiffInlineRun,
    type MarkdownDiffList,
    type MarkdownDiffListItem,
    type MarkdownDiffOpaque,
    type MarkdownDiffParagraph,
    type MarkdownDiffStatus,
    type MarkdownDiffTable,
    type MarkdownDiffTableCell,
    type MarkdownDiffTableRow,
} from "./markdownDiffModel";
export {
    fileReferenceFragment,
    fileReferenceSplit,
    type FileLinkOpenHandler,
    type FileOpenHandler,
    type FileReference,
} from "./fileReference";
export { MathFormula, type MathFormulaProps } from "./MathFormula";
export { MermaidDiagram, type MermaidDiagramProps } from "./MermaidDiagram";
export { Icon, type IconName, iconNames, type IconProps } from "./Icon";
export {
    Ionicon,
    type IoniconName,
    type IoniconProps,
    ioniconNames,
    Octicon,
    type OcticonName,
    type OcticonProps,
    octiconNames,
    type VectorGlyph,
    VectorGlyphIcon,
    type VectorGlyphIconProps,
    vectorGlyphOf,
} from "./vectorIcons/VectorIcon";
export {
    DayDivider,
    Message,
    MessageList,
    type MessageDeliveryState,
    type MessageImage,
    type MessageListProps,
    type MessageListLegacyScrollPosition,
    type MessageListScrollPosition,
    type MessageProps,
    MESSAGE_RECEIPT_WIDTH,
    type MessageReceipt,
    type MessageReceiptState,
    type MessageReaction,
    type MessageSegment,
    SystemNotice,
    type SystemNoticeSegment,
    UNREAD_DIVIDER_HEIGHT,
    UnreadDivider,
} from "./Message";
export {
    messageListRowHeightCheckInstall,
    type MessageListRowHeightMismatch,
} from "./messageListRowHeightCheck";
export {
    MessageSettingsLinksContext,
    type LinkOpenHandler,
    type LinkOpenPlacement,
    type MessageGenerationStatus,
    type MessageSettingsLinks,
    renderMessageMarkdown,
} from "./MessageMarkdown";
export {
    messageFileLinkFromHref,
    messageReferenceFromHref,
    messageReferencesPlainText,
    type MessageArtifactPreview,
    type MessageHandbookPages,
    type MessageHandbookPageView,
    type MessageReferences,
    type MessageReferenceView,
} from "./messageReferences";
export { Lightbox, type LightboxProps } from "./Lightbox";
export {
    ConversationMediaLightbox,
    type ConversationMediaLightboxItem,
    type ConversationMediaLightboxProps,
} from "./ConversationMediaLightbox";
export {
    ThemeScope,
    type ScrollbarVisibility,
    type ThemeMode,
    type ThemeScopeProps,
} from "./ThemeScope";
export { haptic, type HapticSignal } from "./haptics";
export {
    Sidebar,
    sidebarReorderMove,
    type SidebarHeaderAction,
    type SidebarItem,
    type SidebarItemAction,
    type SidebarNumberShortcutTarget,
    type SidebarProps,
    type SidebarReorder,
    type SidebarSplitSide,
    type SidebarRowsVisible,
    type SidebarDropSegment,
    type SidebarSection,
} from "./Sidebar";
export {
    SidebarSectionContext,
    SidebarSectionTail,
    type SidebarSectionContextProps,
    type SidebarSectionTailProps,
} from "./SidebarSectionDetails";
export {
    WorkCoordinationSummary,
    type WorkCoordinationSummaryProps,
} from "./WorkCoordinationSummary";
export {
    FeedbackButton,
    FeedbackCard,
    type FeedbackButtonProps,
    type FeedbackCardProps,
} from "./FeedbackButton";
export {
    SidebarFooter,
    type SidebarFooterProps,
    type SidebarThemeMode,
    type SidebarThemeOption,
} from "./SidebarFooter";
export { SidebarIconGrid, type SidebarIconGridProps } from "./SidebarIconGrid";
export {
    SidebarSearchField,
    sidebarSearchResults,
    type SidebarSearchFieldConfig,
    type SidebarSearchFieldProps,
} from "./SidebarSearchField";
export {
    SidebarSpaceBar,
    type SidebarSpaceBarProps,
    type SidebarSpaceBarSpace,
} from "./SidebarSpaceBar";
export { SidebarSetupAction, type SidebarSetupActionProps } from "./SidebarSetupAction";
export {
    SidebarConnectionAction,
    type SidebarConnectionActionProps,
} from "./SidebarConnectionAction";
export { SidebarAnnouncement, type SidebarAnnouncementProps } from "./SidebarAnnouncement";
export { SidebarErrorNotice, type SidebarErrorNoticeProps } from "./SidebarErrorNotice";
export {
    SidebarConsoleAction,
    consoleWatchStoreNoop,
    type ConsoleWatchEntry,
    type ConsoleWatchSnapshot,
    type ConsoleWatchSource,
    type ConsoleWatchStore,
    type SidebarConsoleActionProps,
} from "./SidebarConsoleAction";
export {
    SidebarKeepAwakeMenu,
    type SidebarKeepAwakeMenuProps,
    type SidebarKeepAwakeMode,
} from "./SidebarKeepAwakeMenu";
export {
    SidebarUpdateAction,
    type SidebarUpdateActionProps,
    type SidebarUpdateContributor,
    type SidebarUpdateContributors,
    type SidebarUpdateNotes,
    type SidebarUpdateNotesList,
} from "./SidebarUpdateAction";
export {
    DesktopStartupScreen,
    type DesktopStartupPhase,
    type DesktopStartupScreenProps,
    type DesktopStartupUpdate,
    type DesktopStartupValues,
} from "./DesktopStartupScreen";
export {
    AgentActivityRow,
    type ActivityMotion,
    type ActivityTreatment,
    type AgentActivityRowProps,
} from "./AgentActivityRow";
export {
    AgentToolSection,
    ToolCallsGroupedContext,
    type AgentToolSectionProps,
} from "./AgentToolSection";
export {
    conversationToolSections,
    type ConversationToolSection,
    type ConversationToolSectionMemory,
    type ConversationToolSections,
} from "./conversationToolSections";
export { ConversationEntryView, type ConversationEntryViewProps } from "./ConversationEntryView";
export { DelegatedAgentActivity, type DelegatedAgentActivityProps } from "./DelegatedAgentActivity";
export { ContextMenu, type ContextMenuProps } from "./ContextMenu";
export { SidebarDownloadsAction, type SidebarDownloadsActionProps } from "./SidebarDownloadsAction";
export {
    FileDownloadContext,
    FileRevealContext,
    LinkContextMenu,
    LinkCopyContext,
    type FileDownload,
    type FileReveal,
    type LinkContextMenuProps,
} from "./LinkContextMenu";
export {
    ConversationFileActionsContext,
    useFileMenu,
    type ConversationFileActions,
    type FileMenuActions,
} from "./FileMenu";
export { ContextMeter, type ContextMeterProps } from "./ContextMeter";
export { ComposerThisComputer, type ComposerThisComputerProps } from "./ComposerThisComputer";
export {
    fileTreeBuild,
    fileTreeExpanded,
    fileTreeFlatten,
    fileTreeRanked,
    fileTreeVisibleFiles,
    type FileTreeBuildEntry,
    type FileTreeExpansion,
} from "./fileTreeBuild";
export { filePathMatches } from "./fileTreeSearch";
export { fileEntriesSort, fileNameCompare, filePathCompare } from "./fileTreeSort";
export {
    ConversationView,
    type ConversationReceipts,
    type ConversationViewProps,
    type ConversationLeadingHeader,
} from "./ConversationView";
export {
    ComposerFooterBar,
    ConversationDock,
    type ComposerFooterBarProps,
    type ConversationDockProps,
} from "./ConversationDock";
export {
    HappyAgentUserInputPrompt,
    type HappyAgentUserInputAnswerMap,
    type HappyAgentUserInputPromptProps,
    type HappyAgentUserInputPromptVariant,
} from "./HappyAgentUserInputPrompt";
export {
    GenUiFormCard,
    GenUiFormRecord,
    GenUiFormTray,
    genUiFormCountdownText,
    genUiFormOutcomeText,
    genUiFormTone,
    type GenUiFormAnswerHandler,
    type GenUiFormCardProps,
    type GenUiFormTone,
    type GenUiFormRecordProps,
    type GenUiFormTrayProps,
} from "./GenUiFormTray";
export {
    HappyAgentControlMenu,
    type HappyAgentControlMenuProps,
    HappyAgentSessionControls,
    type HappyAgentSessionControlsProps,
} from "./HappyAgentSessionControls";
export {
    CommandPicker,
    commandPickerItems,
    type CommandPickerItem,
    type CommandPickerProps,
} from "./CommandPicker";
export { HappyAgentUsagePanel, type HappyAgentUsagePanelProps } from "./HappyAgentUsagePanel";
export { HappyAgentDevicesPanel, type HappyAgentDevicesPanelProps } from "./HappyAgentDevicesPanel";
export {
    HappyAgentProjectSettingsDialog,
    type HappyAgentProjectComputeChoice,
    type HappyAgentProjectComputeMode,
    type HappyAgentProjectComputeSection,
    type HappyAgentProjectSettingsDialogProps,
    type HappyAgentProjectSetupSection,
} from "./HappyAgentProjectSettingsDialog";
export {
    HappyAgentAgentSettingsButton,
    HappyAgentAgentSettingsDialog,
    type HappyAgentAgentSettingsDialogProps,
} from "./HappyAgentAgentSettingsDialog";
export { HappyAgentAgentUsage, type HappyAgentAgentUsageProps } from "./HappyAgentAgentUsage";
export {
    HappyAgentCreateBotPage,
    type HappyAgentCreateBotPageProps,
} from "./HappyAgentCreateBotPage";
export {
    HappyAgentCreateTaskPage,
    type HappyAgentCreateTaskPageProps,
    type HappyAgentCreateTaskPrivacy,
} from "./HappyAgentCreateTaskPage";
export { HomeCards, type HomeCardIcon, type HomeCardItem, type HomeCardsProps } from "./HomeCards";
export {
    NewTabComposerTarget,
    NewTabPicker,
    type NewTabComposerTargetProps,
    type NewTabFinderProps,
    type NewTabFinderRow,
    type NewTabCreate,
    type NewTabGoTo,
    type NewTabKind,
    type NewTabPickerProps,
} from "./NewTabPicker";
export {
    HappyAgentPrivateTaskBar,
    type HappyAgentPrivateTaskBarProps,
} from "./HappyAgentPrivateTaskBar";
export { PrivateToggle, type PrivateToggleProps } from "./PrivateToggle";
export {
    TaskAudienceSwitch,
    type TaskAudience,
    type TaskAudienceSwitchProps,
} from "./TaskAudienceSwitch";
export { taskSelfDestructChoices, type TaskSelfDestructChoice } from "./taskSelfDestruct";
export {
    HappyAgentProjectCloneDialog,
    type HappyAgentProjectCloneDialogProps,
} from "./HappyAgentProjectCloneDialog";
export {
    HappyAgentTaskBrowseDialog,
    type HappyAgentTaskBrowseDialogProps,
    type HappyAgentTaskBrowseEntry,
} from "./HappyAgentTaskBrowseDialog";
export {
    HappyAgentActivityHeading,
    HappyAgentActivityPanel,
    type HappyAgentActivityPanelProps,
} from "./HappyAgentActivityPanel";
export { HappyAgentThreadsPanel, type HappyAgentThreadsPanelProps } from "./HappyAgentThreadsPanel";
export {
    HappyAgentActivitySections,
    type HappyAgentActivitySectionsProps,
} from "./HappyAgentActivitySections";
export {
    HappyAgentContextBrowser,
    type HappyAgentContextBrowserProps,
} from "./HappyAgentContextBrowser";
export {
    HappyAgentComputePanel,
    type HappyAgentActivityCompute,
    type HappyAgentActivityRepository,
    type HappyAgentComputePanelProps,
} from "./HappyAgentComputePanel";
export {
    HappyAgentActivityCard,
    HappyAgentActivityStatusPill,
    happyAgentActivityLabel,
    happyAgentActivityTone,
    happyAgentActivityUpdatedText,
    type HappyAgentActivityAgent,
    type HappyAgentActivityCardActions,
    type HappyAgentActivityCardProps,
    type HappyAgentActivityCondition,
    type HappyAgentActivityTone,
} from "./HappyAgentActivityCard";
export {
    HappyAgentActivityMasonry,
    happyAgentActivityMasonryColumns,
    type HappyAgentActivityMasonryCard,
    type HappyAgentActivityMasonryProps,
} from "./HappyAgentActivityMasonry";
export {
    HappyAgentActivityHistoryRow,
    happyAgentActivityOutcomeText,
    type HappyAgentActivityHistoryRowProps,
} from "./HappyAgentActivityHistoryRow";
export {
    HappyAgentActivityGroups,
    type HappyAgentActivityGroupCard,
    type HappyAgentActivityGroupsProps,
} from "./HappyAgentActivityGroups";
export { HappyAgentActivityLive, type HappyAgentActivityLiveProps } from "./HappyAgentActivityLive";
export {
    HappyAgentActivityHeaderStatus,
    type HappyAgentActivityHeaderStatusProps,
} from "./HappyAgentActivityHeaderStatus";
export {
    SearchField,
    type SearchFieldEditableProps,
    type SearchFieldOpenerProps,
    type SearchFieldProps,
    WindowDragRegion,
    type WindowDragRegionProps,
} from "./TitleBar";
export {
    TextField,
    type TextFieldProps,
    type TextFieldSize,
    type TextFieldType,
} from "./TextField";
export { Select, type SelectOption, type SelectProps, type SelectSize } from "./Select";
export {
    SPINNER_FRAMES,
    SPINNER_VARIANTS,
    Spinner,
    type SpinnerProps,
    type SpinnerTone,
    type SpinnerVariant,
} from "./Spinner";
export {
    ShimmerText,
    type ShimmerTextProps,
    type ShimmerTextSweep,
    type ShimmerTextTone,
} from "./ShimmerText";
export { UsageRing, type UsageRingProps, type UsageRingTone, usageRingTone } from "./UsageRing";
export { PoolDial, type PoolDialProps, type PoolDialSize } from "./PoolDial";
export { CloudPoolSummary, type CloudPoolSummaryProps } from "./CloudPoolSummary";
export { WaitRing, type WaitRingProps, waitFinishDateLabel, waitRemainingLabel } from "./WaitRing";
export { OneTimeCode, type OneTimeCodeProps } from "./OneTimeCode";
export { oneTimeCodeGroups, oneTimeCodeSecondsLeft } from "./oneTimeCodeFormat";
export { WorkspaceLifecycleLane, type WorkspaceLifecycleLaneProps } from "./WorkspaceLifecycleLane";
export {
    WorkspaceLifecycleNotice,
    workspaceLifecycleNoticeLines,
    type WorkspaceLifecycleNoticeProps,
    type WorkspaceLifecycleNoticeSize,
    type WorkspaceLifecyclePhase,
} from "./WorkspaceLifecycleNotice";
export { Switch, type SwitchProps, type SwitchSize } from "./Switch";
export { Checkbox, type CheckboxProps } from "./Checkbox";
export { ConversationChatCard, type ConversationChatCardProps } from "./ConversationChatCard";
export {
    SegmentedControl,
    type SegmentedControlProps,
    type SegmentedControlSegment,
    type SegmentedControlTag,
    type SegmentedControlSize,
} from "./SegmentedControl";
export {
    SegmentedProgress,
    type SegmentedProgressProps,
    type SegmentedProgressSegment,
    type SegmentedProgressState,
} from "./SegmentedProgress";
export {
    OnboardingSteps,
    type OnboardingStepsProps,
    type OnboardingStage,
    type MobileOnboardingStage,
} from "./OnboardingSteps";
export { Banner, type BannerAction, type BannerProps, type BannerTone } from "./Banner";
export {
    EmptyState,
    type EmptyStateAction,
    type EmptyStateProps,
    type EmptyStateSize,
} from "./EmptyState";
export { RenderErrorBoundary, type RenderErrorBoundaryProps } from "./RenderErrorBoundary";
export { ViewErrorFallback, type ViewErrorFallbackProps } from "./ViewErrorFallback";
export { SetupDrift, type SetupDriftProps } from "./SetupDrift";
export {
    LottieScene,
    type LottieSceneName,
    type LottieScenePlay,
    type LottieSceneProps,
} from "./LottieScene";
export { type TabItem, Tabs, type TabsProps, type TabsSize } from "./Tabs";
export { TabbedPane, type TabbedPaneProps } from "./TabbedPane";
export { TabStripHeading, type TabStripHeadingProps } from "./TabStripHeading";
export {
    SplitPanes,
    type SplitPaneName,
    type SplitPanesProps,
    type SplitPanesSplit,
} from "./SplitPanes";
export { useSplitPaneFocused } from "./splitPaneFocus";
export { TaskLayout, type TaskLayoutPaneName, type TaskLayoutProps } from "./TaskLayout";
export { HeaderPill, type HeaderPillAppearance, type HeaderPillProps } from "./HeaderPill";
export {
    PaneHeader,
    type PaneHeaderChrome,
    type PaneHeaderProps,
    type PaneHeaderRename,
} from "./PaneControls";
export {
    DeferredPane,
    type DeferredPaneCurrent,
    type DeferredPanePending,
    type DeferredPaneProps,
} from "./DeferredPane";
export { RetainedViews, type RetainedView, type RetainedViewsProps } from "./RetainedViews";
export { BrowserGuestFrame, BrowserGuestSlot } from "./BrowserGuestFrame";
export { PageGuestSlot, type PageGuestRetention } from "./pageGuest";
export { TransferZone, type TransferZoneProps } from "./TransferZone";
export {
    TRANSFER_ZONE_ATTRIBUTE,
    type TabTransferTarget,
    type TransferDrop,
    type TransferZoneState,
} from "./tabTransfer";
export { Toolbar, type ToolbarProps, type ToolbarSearch } from "./Toolbar";
export {
    ConfirmPopover,
    type ConfirmPopoverProps,
    type ConfirmPopoverTone,
} from "./ConfirmPopover";
export { EntityEmoji, EntityIconImage, type EntityIconTile } from "./EntityIconImage";
export {
    EntityIconPicker,
    type EntityIconPickerFace,
    type EntityIconPickerProps,
    type EntityIconPickerTile,
} from "./EntityIconPicker";
export { Menu, type MenuItem, type MenuProps } from "./Menu";
export { MenuButton, type MenuButtonProps } from "./MenuButton";
export { ModalSections, type ModalSection, type ModalSectionsProps } from "./ModalSections";
export { Modal, type ModalFrame, type ModalProps, type ModalSize, type ModalTone } from "./Modal";
export {
    type WindowsSandboxSetupProps,
    type WindowsSandboxSetupState,
} from "./WindowsSandboxSetup";
export {
    ModalOverlay,
    ModalOverlayPresence,
    useModalOverlayPresence,
    type ModalOverlayPresenceProps,
    type ModalOverlayPresenceState,
    type ModalOverlayProps,
} from "./ModalOverlay";
export {
    CloudSignInNoticeDialog,
    type CloudSignInNoticeAccount,
    type CloudSignInNoticeChiefOfStaff,
    type CloudSignInNoticeDialogProps,
    type CloudSignInNoticeFailure,
    type CloudSignInNoticeTeam,
    type CloudSignInNoticeView,
} from "./CloudSignInNoticeDialog";
export {
    CloudOnboardingGitHubDialog,
    CloudOnboardingToolDialog,
    CloudOnboardingToolsBody,
    type CloudOnboardingGitHubDialogProps,
    type CloudOnboardingTool,
    type CloudOnboardingToolDialogProps,
    type CloudOnboardingToolForm,
    type CloudOnboardingToolsBodyProps,
    type CloudOnboardingToolsGitHub,
    type CloudOnboardingToolsJob,
} from "./CloudOnboardingTools";
export {
    type CloudOnboardingComputerCommand,
    type CloudOnboardingComputerProgress,
    type CloudOnboardingComputerSetup,
    type CloudOnboardingComputerOs,
    type CloudOnboardingComputerReader,
    type CloudOnboardingComputerRow,
    type CloudOnboardingComputerRowState,
} from "./CloudOnboardingComputer";
export {
    InferenceDiscoveryList,
    type InferenceDiscoveryListProps,
    type InferenceDiscoveryRow,
    type InferenceDiscoveryRowState,
    type InferenceDiscoveryStatus,
} from "./InferenceDiscoveryList";
export { ThisComputerRunsAs, type ThisComputerRunsAsProps } from "./ThisComputerRunsAs";
export { type CloudOnboardingPhoneSignIn } from "./CloudOnboardingPhoneSignIn";
export {
    CloudOnboardingScreen,
    CloudOnboardingPhoneHandoff,
    type CloudOnboardingPhoneHandoffProps,
    type CloudOnboardingAmount,
    type CloudOnboardingPerk,
    type CloudOnboardingPromotion,
    type CloudOnboardingInvite,
    type CloudOnboardingScreenProps,
    type CloudOnboardingStep,
    type CloudOnboardingStepGroup,
    type CloudOnboardingView,
} from "./CloudOnboardingScreen";
export {
    ChiefOfStaffIntroScreen,
    type ChiefOfStaffIntroScreenProps,
} from "./ChiefOfStaffIntroScreen";
export {
    CloudOnboardingDiscoverControl,
    CloudOnboardingProviderMark,
    CloudOnboardingProviderRows,
    type CloudOnboardingDiscover,
    type CloudOnboardingDiscoveredItem,
    type CloudOnboardingDiscoveredState,
    cloudOnboardingProviderName,
    type CloudOnboardingProvider,
    type CloudOnboardingProviderAccount,
    type CloudOnboardingProviderRow,
} from "./CloudOnboardingProviderRows";
export {
    CloudOnboardingProviderDialog,
    type CloudOnboardingProviderDialogProps,
    type CloudOnboardingProviderDialogProvider,
    type CloudOnboardingProviderWay,
} from "./CloudOnboardingProviderDialog";
export {
    CloudConnectScreen,
    type CloudConnectAvailability,
    type CloudConnectRemembered,
    type CloudConnectScreenProps,
    type CloudConnectSignInMethod,
    type CloudConnectServer,
    type CloudConnectView,
} from "./CloudConnectScreen";
export {
    CloudOnboardingChat,
    cloudOnboardingChatCardShown,
    type CloudOnboardingChatInput,
    type CloudOnboardingChatMessage,
    type CloudOnboardingChatOption,
    type CloudOnboardingChatProps,
} from "./CloudOnboardingChat";
export {
    CloudOnboardingChatAttachments,
    type CloudOnboardingChatAttachment,
    type CloudOnboardingChatImage,
    type CloudOnboardingChatYoutubePage,
} from "./CloudOnboardingChatAttachments";
export {
    CloudOnboardingChatChoices,
    type CloudOnboardingChatChoicesProps,
} from "./CloudOnboardingChatChoices";
export { themeCrossfade, windowCrossfade } from "./themeCrossfade";
export {
    CloudOnboardingChatStep,
    type CloudOnboardingChatStepKind,
    type CloudOnboardingChatStepCopy,
    type CloudOnboardingChatStepProps,
    type CloudOnboardingChatStepResult,
} from "./CloudOnboardingChatStep";
export {
    CloudServerAccessScreen,
    type CloudServerAccessScreenProps,
    type CloudServerAccessState,
} from "./CloudServerAccessScreen";
export {
    CloudWaitlist,
    type CloudWaitlistAvailability,
    type CloudWaitlistProps,
} from "./CloudWaitlist";
export { CloudInviteScreen, type CloudInviteScreenProps } from "./CloudInviteScreen";
export {
    ClientToolPromptDialog,
    type ClientToolPromptDialogProps,
    type ClientToolPromptWords,
} from "./ClientToolPromptDialog";
export {
    HappyLinkNoticeDialog,
    type HappyLinkNoticeDialogProps,
    type HappyLinkNoticeView,
} from "./HappyLinkNoticeDialog";
export {
    IMAGE_CROP_MAX_ZOOM,
    imageCropClamp,
    imageCropEdge,
    imageCropInitial,
    imageCropOpen,
    imageCropPan,
    imageCropRegion,
    imageCropZoom,
    type ImageCropRegion,
    type ImageCropSize,
    type ImageCropSource,
    type ImageCropView,
} from "./imageCrop";
export {
    PROFILE_PHOTO_CROP_FRAME,
    PROFILE_PHOTO_CROP_STAGE,
    ProfilePhotoCropDialog,
    type ProfilePhotoCropDialogProps,
    type ProfilePhotoCropSource,
} from "./ProfilePhotoCropDialog";
export {
    DefaultAgentForm,
    type DefaultAgentFormProps,
    DEFAULT_AGENT_LUCKY_LABEL,
} from "./DefaultAgentForm";
export {
    CommandPalette,
    type CommandPaletteProps,
    type CommandPaletteScopeOption,
} from "./CommandPalette";
export {
    CommandPaletteResults,
    commandPaletteResultsRows,
    type CommandPaletteCommandRow,
    type CommandPaletteControlRow,
    type CommandPaletteResultsAvatar,
    type CommandPaletteResultsProps,
    type CommandPaletteResultsRow,
    type CommandPaletteResultsSection,
    type CommandPaletteRowEmphasis,
} from "./CommandPaletteResults";
export {
    FormRow,
    type FormRowAlign,
    type FormRowDensity,
    type FormRowLayout,
    type FormRowProps,
} from "./FormRow";
export {
    DocumentEditor,
    documentFragmentName,
    type DocumentEditorPresence,
    type DocumentEditorPresencePayload,
    type DocumentEditorProps,
    type DocumentEditorUser,
} from "./DocumentEditor";
export {
    type StatDelta,
    StatTile,
    type StatTileProps,
    type StatTone,
    type StatTrend,
} from "./StatTile";
export {
    LocalOnboardingScreen,
    localOnboardingInstallCommand,
    localOnboardingStage,
    type LocalOnboardingAccountAdd,
    type LocalOnboardingAccountType,
    type LocalOnboardingAgentSetupPhase,
    type LocalOnboardingAssistant,
    type LocalOnboardingAssistantConnect,
    type LocalOnboardingAssistantOperation,
    type LocalOnboardingBedrock,
    type LocalOnboardingClaudeToken,
    type LocalOnboardingAssistantId,
    type LocalOnboardingCommandCopy,
    type LocalOnboardingInstallShell,
    type LocalOnboardingCustom,
    type LocalOnboardingCustomProvider,
    type LocalOnboardingDownload,
    type LocalOnboardingScreenProps,
    type LocalOnboardingView,
} from "./LocalOnboardingScreen";
export { OnboardingNode, type OnboardingNodeIdentity } from "./OnboardingNode";
export {
    ClaudeSetupTokenDialog,
    ClaudeSetupTokenSteps,
    claudeSetupTokenNormalize,
    type ClaudeSetupTokenDialogProps,
    type ClaudeSetupTokenStepsProps,
} from "./ClaudeSetupTokenDialog";
export {
    PicturePicker,
    PICTURE_PICKER_ACCEPT,
    type PictureChoice,
    type PicturePickerProps,
} from "./PicturePicker";
export { filePick } from "./filePick";
export {
    ProfileSetupScreen,
    type ProfileSetupFormProps,
    type ProfileSetupScreenProps,
} from "./ProfileSetupScreen";
export {
    desktopMobilePairingOptionsCopy,
    type DesktopMobilePairingOptions,
    type DesktopMobileSetupProps,
    type DesktopMobileSetupStep,
} from "./DesktopMobileSetup";
export {
    AgentUpdateCard,
    type AgentUpdateCardAgent,
    type AgentUpdateCardProps,
    type AgentUpdateCardReason,
    type AgentUpdateCardView,
    type AgentUpdateStep,
} from "./AgentUpdateCard";
export { SidebarAgentUpdate, type SidebarAgentUpdateProps } from "./SidebarAgentUpdate";
export {
    WelcomeAppearanceButton,
    WelcomeScreen,
    type WelcomeScreenBackdrop,
    type WelcomeScreenProps,
    type WelcomeScreenWay,
} from "./WelcomeScreen";
export { WelcomeWayToggle, type WelcomeWay, type WelcomeWayToggleProps } from "./WelcomeWayToggle";
export { OnboardingHelp, OnboardingMore } from "./OnboardingHelp";
export { LiquidMetalMark, type LiquidMetalMarkProps } from "./LiquidMetalMark";
export {
    WelcomeDeck,
    type WelcomeDeckProps,
    type WelcomeDeckTint,
    type WelcomeSlide,
    type WelcomeSlideArt,
} from "./WelcomeDeck";
export {
    SetupAssistants,
    type SetupAgentPrompt,
    type SetupAssistantAction,
    type SetupAssistantEntry,
    type SetupAssistantsProps,
    type SetupAssistantsProvider,
} from "./SetupAssistants";
export { SetupCommand, type SetupCommandProps } from "./SetupCommand";
export { SetupPrompt, type SetupPromptProps } from "./SetupPrompt";
export { AssistantMark, type AssistantMarkName, type AssistantMarkProps } from "./AssistantMark";
export {
    SetupHandoff,
    SetupPage,
    SetupProgress,
    type SetupPageAction,
    type SetupPageCornerAction,
    type SetupPageProgress,
    type SetupPageProps,
    type SetupProgressProps,
} from "./SetupPage";
export { SetupRestartContext, SetupRestartCorner, type SetupRestart } from "./SetupRestart";
export { SignOutDialog, type SignOutDialogProps } from "./SignOutDialog";
export {
    type SearchResultAvatar,
    type SearchResultGroup,
    type SearchResultItem,
    SearchResults,
    type SearchResultsProps,
    type SearchResultsVariant,
    type SearchResultType,
} from "./SearchResults";
export {
    FileAttachment,
    type FileAttachmentKind,
    type FileAttachmentProps,
    type FileAttachmentVariant,
} from "./FileAttachment";
export {
    LinkPreviewCard,
    type LinkPreviewCardPreview,
    type LinkPreviewCardProps,
} from "./LinkPreviewCard";
export {
    linkPreviewCardLayout,
    type LinkPreviewCardLayout,
    type LinkPreviewContent,
} from "./linkPreviewLayout";
export { ResultCard, type ResultCardProps } from "./ResultCard";
export {
    ConversationMedia,
    MediaImageTile,
    type ConversationMediaProps,
    type MediaImageTileProps,
} from "./ConversationMedia";
export { MediaVideoTile, type MediaVideoTileProps } from "./MediaVideoTile";
export { MediaModelTile, type MediaModelTileProps } from "./MediaModelTile";
export { type EmojiItem, EmojiPicker, type EmojiPickerProps } from "./EmojiPicker";
export { Sticker, type StickerPicture, type StickerProps } from "./Sticker";
export {
    type ComposerStickers,
    EmojiStickerPicker,
    type EmojiStickerPickerProps,
    type EmojiStickerTab,
} from "./StickerPicker";
export { StickerPackModal, type StickerPackModalProps } from "./StickerPackModal";
export { type PinnedMessage, PinnedMessages, type PinnedMessagesProps } from "./PinnedMessages";
export { TerminalPanel, type TerminalPanelProps } from "./TerminalPanel";
export {
    BrowserPanel,
    type BrowserClosure,
    type BrowserContentProps,
    type BrowserContentRenderer,
    type BrowserContentTarget,
    type BrowserController,
    type BrowserFailure,
    type BrowserContext,
    type BrowserPanelProps,
    type BrowserRefusal,
    type BrowserGuestOwner,
    type BrowserStartPage,
    type BrowserStartRefusal,
    type BrowserStartTool,
} from "./BrowserPanel";
export {
    ComputerPreviewGroup,
    ComputerPreviewHeaderButton,
    type ComputerPreviewGroupProps,
    type ComputerPreviewHeaderButtonProps,
    type ComputerPreviewItem,
} from "./ComputerPreviews";
export {
    ScreenPreviewPanel,
    type ScreenPreviewPanelProps,
    type ScreenPreviewPhase,
    type ScreenPreviewStage,
    type ScreenPreviewStats,
} from "./ScreenPreviewPanel";
export { PageCaptureButtons, type PageCaptureButtonsProps } from "./PageCaptureButtons";
export { type PageCapture, type PageRecording } from "./pageCapture";
export { WindowCover } from "./WindowOverlay";
export { SetupCover } from "./SetupCover";
export { ZoomIndicator } from "./ZoomIndicator";
export { FindBar, type FindBarProps } from "./FindBar";
export { WindowZoomProvider, useWindowZoom } from "./WindowZoom";
export {
    HappyAgentInboxPage,
    type HappyAgentInboxAnswerMap,
    type HappyAgentInboxPageProps,
} from "./pages/inbox/HappyAgentInboxPage";
export {
    HappyAgentUserProfilePage,
    type HappyAgentUserProfilePageProps,
    type HappyAgentUserProfileTaskRow,
    type HappyAgentUserProfileIdentity,
    type HappyAgentUserProfilePresence,
    type HappyAgentUserProfileView,
    type HappyAgentUserProfileEnvironment,
} from "./pages/people/HappyAgentUserProfilePage";
export {
    type HappyAgentArtifactFace,
    type HappyAgentArtifactLabels,
    type HappyAgentArtifactSourceChoice,
} from "./pages/artifacts/artifactPresentation";
export {
    HappyAgentArtifactsPage,
    type HappyAgentArtifactsPageProps,
} from "./pages/artifacts/HappyAgentArtifactsPage";
export {
    HappyAgentPluginsPage,
    type HappyAgentPluginsPageProps,
} from "./pages/plugins/HappyAgentPluginsPage";
export {
    HappyAgentPluginPage,
    HappyAgentPluginSetup,
    type HappyAgentPluginPageProps,
    type HappyAgentPluginSetupNextStep,
    type HappyAgentPluginSetupOutcome,
    type HappyAgentPluginSetupRefusal,
    type HappyAgentPluginSignInRequired,
} from "./pages/plugins/HappyAgentPluginPage";
export type { HappyAgentPluginFormSource } from "./pages/plugins/pluginForm";
export {
    EndpointPicker,
    type EndpointPickerChoices,
    type EndpointPickerOption,
    type EndpointPickerProps,
} from "./EndpointPicker";
export type { PluginPerson } from "./pages/plugins/PluginInstallationsTable";
export {
    HappyAgentAutomatonPage,
    type HappyAgentAutomatonPageProps,
    type HappyAgentAutomatonView,
} from "./pages/automata/HappyAgentAutomatonPage";
export {
    HappyAgentAutomatonCanvasLayer,
    type HappyAgentAutomatonCanvasLayerProps,
    type HappyAgentAutomatonCanvasWidgetBody,
    type HappyAgentAutomatonCanvasWidgetView,
} from "./pages/automata/HappyAgentAutomatonCanvasLayer";
export {
    HappyAgentAutomatonStatusCard,
    type HappyAgentAutomatonStatusCardProps,
} from "./pages/automata/HappyAgentAutomatonStatusCard";
export {
    HappyAgentAutomationsPage,
    type HappyAgentAutomationsPageEntry,
    type HappyAgentAutomationsPageProps,
} from "./pages/automata/HappyAgentAutomationsPage";
export {
    HappyAgentAutomatonUsageStrip,
    type HappyAgentAutomatonUsageStripProps,
} from "./pages/automata/HappyAgentAutomatonUsageStrip";
export {
    HappyAgentPipelinesPage,
    type HappyAgentPipelinesPageProps,
} from "./pages/pipelines/HappyAgentPipelinesPage";
export {
    HappyAgentHandbookHeaderActions,
    HappyAgentHandbookPage,
    type HappyAgentHandbookHeaderActionsProps,
    type HappyAgentHandbookPageProps,
} from "./pages/handbook/HappyAgentHandbookPage";
export {
    HappyAgentHandbookHeader,
    type HappyAgentHandbookHeaderProps,
} from "./pages/handbook/HappyAgentHandbookHeader";
export {
    HANDBOOK_FOLDER_ICONS,
    handbookPath,
    handbookTreeOf,
    type HandbookTree,
    type HappyAgentHandbookFolderView,
    type HappyAgentHandbookListRow,
} from "./pages/handbook/handbookTree";
export {
    HappyAgentHandbookHome,
    type HappyAgentHandbookHomeProps,
} from "./pages/handbook/HappyAgentHandbookHome";
export {
    HappyAgentHandbookFolderDialog,
    type HappyAgentHandbookFolderDialogProps,
} from "./pages/handbook/HappyAgentHandbookFolderDialog";
export {
    HappyAgentHandbookMovePicker,
    type HappyAgentHandbookMovePickerProps,
} from "./pages/handbook/HappyAgentHandbookMovePicker";
export {
    HappyAgentHandbookEditor,
    type HappyAgentHandbookDraftSync,
    type HappyAgentHandbookEditorContent,
    type HappyAgentHandbookEditorProps,
    type HappyAgentHandbookSecurityControl,
} from "./pages/handbook/HappyAgentHandbookEditor";
export {
    HappyAgentHandbookHistoryPanel,
    type HappyAgentHandbookHistoryPanelProps,
    type HappyAgentHandbookHistoryRow,
} from "./pages/handbook/HappyAgentHandbookHistoryPanel";
export {
    HandbookFaces,
    handbookActorName,
    handbookNames,
    type HappyAgentHandbookComparisonView,
    type HappyAgentHandbookMetadataChangeView,
    type HappyAgentHandbookPerson,
} from "./pages/handbook/handbookPresentation";
export {
    HappyAgentPipelinePage,
    type HappyAgentPipelinePageProps,
} from "./pages/pipelines/HappyAgentPipelinePage";
export {
    HappyAgentPipelineRunPage,
    type HappyAgentPipelineRunPageProps,
} from "./pages/pipelines/HappyAgentPipelineRunPage";
export {
    PipelineGraph,
    PipelineGraphLegend,
    PIPELINE_GRAPH_METRICS,
    type PipelineGraphEdge,
    type PipelineGraphNode,
    type PipelineGraphProps,
} from "./pages/pipelines/PipelineGraph";
export {
    pipelineGraphLayout,
    type PipelineGraphLayout,
} from "./pages/pipelines/pipelineGraphLayout";
export { type PipelineLabels } from "./pages/pipelines/pipelinePresentation";
export {
    HappyAgentArtifactsPanel,
    type HappyAgentArtifactsPanelProps,
} from "./pages/artifacts/HappyAgentArtifactsPanel";
export {
    HappyAgentArtifactViewer,
    type HappyAgentArtifactViewerProps,
} from "./pages/artifacts/HappyAgentArtifactViewer";
export {
    ArtifactLivePage,
    type ArtifactLivePageContentProps,
    type ArtifactLivePageProps,
    type ArtifactLiveRenderer,
} from "./pages/artifacts/ArtifactLivePage";
export { artifactHtmlDocument } from "./pages/artifacts/artifactHtmlDocument";
export {
    HappyAgentSpaceFrame,
    type HappyAgentSpaceFrameProps,
} from "./pages/spaces/HappyAgentSpaceFrame";
export {
    feedActivityText,
    feedActorsText,
    feedSubjectLabel,
    type HappyAgentFeedActor,
    type HappyAgentFeedCover,
    type HappyAgentFeedEntry,
    type HappyAgentFeedFace,
    type HappyAgentFeedListState,
    type HappyAgentFeedSubjectKind,
} from "./pages/feed/feedPresentation";
export {
    HappyAgentFeedPage,
    type HappyAgentFeedForYou,
    type HappyAgentFeedPageProps,
} from "./pages/feed/HappyAgentFeedPage";
export type { FeedScrollPosition } from "./pages/feed/FeedVirtualList";
export { ComputerNamesContext } from "./computerNames";
export { LinkBlockedModal } from "./pages/links/LinkBlockedModal";
export { ComputerLinkPage, type ComputerLinkPageProps } from "./pages/links/ComputerLinkPage";
export {
    HappyAgentQuestCard,
    type HappyAgentQuestCardProps,
    type HappyAgentQuestView,
} from "./pages/quests/HappyAgentQuestCard";
export {
    HappyAgentQuestsPage,
    type HappyAgentQuestsPageEntry,
    type HappyAgentQuestsPageProps,
} from "./pages/quests/HappyAgentQuestsPage";
export {
    HappyAgentQuestMissionsPage,
    type HappyAgentQuestMissionsPageProps,
    QuestNotices,
    type QuestTreePageActions,
} from "./pages/quests/HappyAgentQuestMissionsPage";
export { type QuestArtifactsActions, QuestArtifacts } from "./pages/quests/QuestArtifacts";
export { QuestBoard, type QuestBoardActions } from "./pages/quests/QuestBoard";
export { QuestChildren } from "./pages/quests/QuestChildren";
export {
    QuestFeed,
    type QuestArtifactPick,
    type QuestFeedActions,
    type QuestFeedProps,
} from "./pages/quests/QuestFeed";
export { type QuestEntityPick } from "./pages/quests/QuestFields";
export { QuestFindList, type QuestFindItem } from "./pages/quests/QuestFindList";
export type {
    QuestGrantPick,
    QuestGrantsActions,
    QuestGrantsView,
} from "./pages/quests/QuestGrants";
export {
    QuestNodeModal,
    type QuestNodeActs,
    type QuestNodeModalProps,
    QuestNodeState,
    QuestTeamViewModal,
} from "./pages/quests/QuestNodeModal";
export { QuestNodeView, type QuestNodeViewProps } from "./pages/quests/QuestNodeView";
export { QuestOverview, type QuestOverviewProps } from "./pages/quests/QuestOverview";
export { QuestPostView, type QuestPostActions } from "./pages/quests/QuestPostView";
export type { QuestHost, QuestPersonView } from "./pages/quests/questPresentation";
export { questSectionOf } from "./pages/quests/questSections";
export {
    QuestViewSettings,
    type QuestPredicatePick,
    type QuestViewActions,
    type QuestViewLayer,
    type QuestWorkflowPage,
} from "./pages/quests/QuestViewSettings";
export { QuestWorkflow } from "./pages/quests/QuestWorkflow";
export { PopoverButton, type PopoverButtonProps } from "./PopoverButton";
export {
    HappyAgentTaskContentPage,
    type HappyAgentTaskContentPageProps,
} from "./pages/taskContent/HappyAgentTaskContentPage";
export {
    HappyAgentTaskContentChatEmpty,
    type HappyAgentTaskContentChatEmptyProps,
} from "./pages/taskContent/HappyAgentTaskContentChatEmpty";
export { REORDERING_LIST_STATIC, ReorderingList, type ReorderingListProps } from "./ReorderingList";
export {
    SurfaceAvatar,
    SurfaceMemberStack,
    surfaceMembersText,
    surfaceTypeIcon,
    surfaceTypeLabel,
    type HappyAgentSurfaceMemberView,
    type HappyAgentSurfacePicture,
    type HappyAgentSurfaceView,
    type SurfaceAvatarProps,
} from "./pages/surfaces/surfacePresentation";
export {
    HappyAgentSurfaceHeader,
    type HappyAgentSurfaceHeaderProps,
} from "./pages/surfaces/HappyAgentSurfaceHeader";
export { HappyAgentTodoRow, type HappyAgentTodoRowProps } from "./pages/surfaces/HappyAgentTodoRow";
export {
    HappyAgentTodoSurfacePage,
    type HappyAgentTodoSurfacePageProps,
} from "./pages/surfaces/HappyAgentTodoSurfacePage";
export {
    HappyMessagingChannelPage,
    type HappyMessagingChannelCalls,
    type HappyMessagingChannelPageProps,
} from "./pages/messaging/HappyMessagingChannelPage";
export {
    HappyMessagingChannelAbout,
    type HappyMessagingChannelAboutProps,
} from "./pages/messaging/HappyMessagingChannelAbout";
export {
    HappyMessagingChannelCreateDialog,
    type HappyMessagingChannelCreateDialogProps,
    HappyMessagingDmCreateDialog,
    type HappyMessagingDmCreateDialogProps,
    HappyMessagingBrowseDialog,
    type HappyMessagingBrowseDialogProps,
} from "./pages/messaging/HappyMessagingDialogs";
export {
    MessageForwardedPlacesContext,
    MessageForwardingContext,
    type MessageForwardedPlaces,
    type MessageForwarding,
} from "./MessageForwarding";
export { messagingLastMessagePreview } from "./pages/messaging/messagingConversation";
export {
    HappyMessagingChannelSettingsDialog,
    type HappyMessagingChannelSettingsChange,
    type HappyMessagingChannelSettingsDialogProps,
} from "./pages/messaging/HappyMessagingChannelSettingsDialog";
export {
    HappyAgentDocumentSurfacePage,
    type HappyAgentDocumentSurfaceContent,
    type HappyAgentDocumentSurfacePageProps,
    type HappyAgentDocumentSync,
} from "./pages/surfaces/HappyAgentDocumentSurfacePage";
export {
    HappyAgentSurfaceNotMadePage,
    type HappyAgentSurfaceNotMadePageProps,
} from "./pages/surfaces/HappyAgentSurfaceNotMadePage";
export {
    HappyAgentSurfaceReferencePage,
    type HappyAgentSurfaceReferencePageProps,
    type HappyAgentSurfaceReferenceView,
} from "./pages/surfaces/HappyAgentSurfaceReferencePage";
export {
    HappyAgentSurfaceChatPanel,
    type HappyAgentSurfaceChatPanelProps,
    type HappyAgentSurfaceChatPanelState,
} from "./pages/surfaces/HappyAgentSurfaceChatPanel";
export type {
    HappyAgentSurfaceChatToggle,
    HappyAgentSurfaceWidthToggle,
} from "./pages/surfaces/HappyAgentSurfaceHeader";
export {
    HappyAgentCalendarSurfacePage,
    type HappyAgentCalendarSurfacePageProps,
} from "./pages/surfaces/HappyAgentCalendarSurfacePage";
export {
    HappyAgentCalendarEventPopover,
    type HappyAgentCalendarEditorHandlers,
    type HappyAgentCalendarEventPopoverProps,
} from "./pages/surfaces/HappyAgentCalendarEventPopover";
export {
    HappyAgentCalendarMonthView,
    type HappyAgentCalendarMonthViewProps,
} from "./pages/surfaces/HappyAgentCalendarMonthView";
export { CalendarSeriesNote } from "./pages/surfaces/CalendarSeriesNote";
export {
    HappyAgentVaultSurfacePage,
    type HappyAgentVaultSurfacePageProps,
} from "./pages/surfaces/vault/HappyAgentVaultSurfacePage";
export {
    HappyAgentFilesListPage,
    type HappyAgentFilesListPageProps,
    HappyAgentFilesPage,
    type HappyAgentFilesPageMain,
    type HappyAgentFilesPageProps,
    type HappyAgentFilesVaultView,
} from "./pages/files/HappyAgentFilesPage";
export {
    HappyAgentCalendarWeekView,
    type HappyAgentCalendarWeekViewProps,
} from "./pages/surfaces/HappyAgentCalendarWeekView";
export {
    HappyAgentSurfaceUnsupportedPage,
    type HappyAgentSurfaceUnsupportedPageProps,
} from "./pages/surfaces/HappyAgentSurfaceUnsupportedPage";
export {
    HappyAgentSurfaceCreateDialog,
    type HappyAgentSurfaceCreateDialogProps,
    type HappyAgentSurfaceCreateInput,
} from "./pages/surfaces/HappyAgentSurfaceCreateDialog";
export {
    HappyAgentSettingsGroup,
    HappyAgentSettingsSection,
    HappyAgentSettingsShell,
    type HappyAgentSettingsCategory,
    type HappyAgentSettingsGroupProps,
    type HappyAgentSettingsSectionProps,
    type HappyAgentSettingsShellProps,
} from "./pages/settings/HappyAgentSettingsShell";
export {
    HappyAgentSettingsList,
    type HappyAgentSettingsListPage,
    type HappyAgentSettingsListProps,
} from "./pages/settings/HappyAgentSettingsList";
export {
    HappyAgentTaskSettings,
    type HappyAgentTaskSettingsProps,
} from "./pages/settings/HappyAgentTaskSettings";
export { HappyAgentAutoJoinSettings } from "./pages/settings/HappyAgentAutoJoinSettings";
export {
    HappyAgentConnectionSettingsSection,
    type HappyAgentConnectionSettingsSectionProps,
} from "./pages/settings/HappyAgentConnectionSettingsSection";
export {
    HappyAgentSurfaceSettings,
    type HappyAgentSurfaceSettingsProps,
} from "./pages/settings/HappyAgentSurfaceSettings";
export {
    HappyAgentGeneralSettings,
    type HappyAgentAppearanceChoice,
    type HappyAgentGeneralSettingsProps,
    type HappyAgentLinkOpenPlacementChoice,
    type HappyAgentScrollbarVisibilityChoice,
} from "./pages/settings/HappyAgentGeneralSettings";
export {
    HappyAgentVersionsSettings,
    type HappyAgentVersionStatus,
    type HappyAgentVersionsAgent,
    type HappyAgentVersionsComponent,
    type HappyAgentVersionsSettingsProps,
} from "./pages/settings/HappyAgentVersionsSettings";
export {
    HappyAgentExperimentalSettings,
    type HappyAgentExperimentalSettingsProps,
} from "./pages/settings/HappyAgentExperimentalSettings";
export {
    HappyAgentProductAnalyticsSettings,
    type HappyAgentProductAnalyticsSettingsProps,
} from "./pages/settings/HappyAgentProductAnalyticsSettings";
export {
    HappyAgentAccountSettings,
    type HappyAgentAccountSettingsProps,
} from "./pages/settings/HappyAgentAccountSettings";
export {
    HappyAgentMobileSettings,
    type HappyAgentMobileSettingsProps,
    type HappyAgentMobileStatus,
} from "./pages/settings/HappyAgentMobileSettings";
export {
    HappyAgentMobileLinkDialog,
    type HappyAgentMobileLinkDialogProps,
} from "./pages/settings/HappyAgentMobileLinkDialog";
export {
    MobileDirectConnectionSection,
    MobileDirectEmoji,
    MobileDirectPairingPanel,
    MobileDirectRemoveConfirmation,
    mobileDirectPairingEngaged,
    type MobileDirectConnectionSectionProps,
    type MobileDirectConnector,
    type MobileDirectConnectorState,
    type MobileDirectDeviceClaim,
    type MobileDirectEmojiProps,
    type MobileDirectPairedDevice,
    type MobileDirectPairing,
    type MobileDirectPairingPanelProps,
    type MobileDirectPairingStatus,
    type MobileDirectPlatform,
    type MobileDirectRemoval,
    type MobileDirectRemoveConfirmationProps,
    type MobileDirectSocketStatus,
} from "./MobileDirectConnection";
export {
    MobilePairingOptions,
    type MobilePairingOptionsLayout,
    type MobilePairingOptionsProps,
} from "./MobilePairingOptions";
export { MobileLinkCodes, type MobileLinkCodesProps } from "./MobileLinkCodes";
export { MobileLegacyLinkCodes, type MobileLegacyLinkCodesProps } from "./MobileLegacyLinkCodes";
export {
    MobileAccessConfirmation,
    type MobileAccessConfirmationProps,
    type MobileAccessConfirmationState,
} from "./MobileAccessConfirmation";
export {
    HappyAgentDebugSettings,
    type HappyAgentDebugSettingsProps,
    type HappyAgentDebugTarget,
} from "./pages/settings/HappyAgentDebugSettings";
export {
    HappyAgentConsoleWatchSettings,
    type HappyAgentConsoleWatchSettingsProps,
} from "./pages/settings/HappyAgentConsoleWatchSettings";
export {
    HappyAgentDebugLogPanel,
    type HappyAgentDebugLogPanelEntry,
    type HappyAgentDebugLogPanelProps,
} from "./pages/settings/HappyAgentDebugLogPanel";
export {
    HappyAgentProfilerSettings,
    type HappyAgentProfilerCapabilities,
    type HappyAgentProfilerSettingsProps,
    type HappyAgentProfilerStatus,
} from "./pages/settings/HappyAgentProfilerSettings";
export {
    HappyAgentInstructionsSettings,
    type HappyAgentInstructionDocument,
    type HappyAgentInstructionsSettingsProps,
} from "./pages/settings/HappyAgentInstructionsSettings";
export {
    HappyAgentProviderSettings,
    type HappyAgentProviderModelRow,
    type HappyAgentProviderRow,
    type HappyAgentProviderKeyInput,
    type HappyAgentProviderKeyRow,
    type HappyAgentProviderKeyState,
    type HappyAgentProviderKeys,
    type HappyAgentProviderSettingsProps,
    type HappyAgentProviderStatus,
    type HappyAgentProviderTokenEditorProps,
} from "./pages/settings/HappyAgentProviderSettings";
export {
    HappyAgentProviderLogin,
    happyAgentProviderSignInStep,
    type HappyAgentProviderSignInDialogProps,
    type HappyAgentProviderCredentialSourceId,
    type HappyAgentProviderSignInCliId,
    type HappyAgentProviderSignInFailure,
    type HappyAgentProviderSignInFlow,
    type HappyAgentProviderSignInMethodId,
    type HappyAgentProviderLoginProps,
    type HappyAgentProviderSignInRow,
} from "./pages/settings/HappyAgentProviderSignIn";
export {
    happyAgentProviderAccountLine,
    type HappyAgentProviderAccountActivity,
    type HappyAgentProviderAccountLine,
    type HappyAgentProviderAccountTone,
} from "./pages/settings/happyAgentProviderAccountStatus";
export {
    HappyAgentCustomProviderDialog,
    type HappyAgentCustomProviderDialogProps,
    type HappyAgentCustomProviderModelValues,
    type HappyAgentCustomProviderProtocolId,
    type HappyAgentCustomProviderValues,
} from "./pages/settings/HappyAgentCustomProviderDialog";
export {
    HappyAgentDangerSettings,
    type HappyAgentDangerSettingsProps,
} from "./pages/settings/HappyAgentDangerSettings";
export {
    HappyAgentClientToolSettings,
    type HappyAgentClientToolSettingsProps,
} from "./pages/settings/HappyAgentClientToolSettings";
export {
    HappyAgentBrowserSettings,
    type HappyAgentBrowserSettingsProps,
} from "./pages/settings/HappyAgentBrowserSettings";
export {
    HappyAgentInvitesDialog,
    HappyAgentMemberDialog,
    HappyAgentMembersSettings,
    happyAgentExternalSystemLabel,
    type HappyAgentExternalUserRow,
    type HappyAgentInviteGrantView,
    type HappyAgentInvitesDialogProps,
    type HappyAgentInvitesStep,
    type HappyAgentMemberDialogProps,
    type HappyAgentInviteNoticeView,
    type HappyAgentInviteRow,
    type HappyAgentInviteStatus,
    type HappyAgentMemberBotRow,
    type HappyAgentMemberRow,
    type HappyAgentMembersSettingsProps,
} from "./pages/settings/HappyAgentMembersSettings";
export {
    HAPPY_AGENT_TEAM_DESCRIPTION_LIMIT,
    HAPPY_AGENT_TEAM_PALETTE,
    HappyAgentTeamDeleteDialog,
    HappyAgentTeamDetailsDialog,
    HappyAgentTeamMark,
    happyAgentTeamColorLabel,
    HappyAgentTeamPage,
    HappyAgentTeamPickDialog,
    HappyAgentTeamsChoiceFields,
    HappyAgentTeamsSettings,
    type HappyAgentTeamCandidateRow,
    type HappyAgentTeamChoiceRow,
    type HappyAgentTeamColorName,
    type HappyAgentTeamDeleteDialogProps,
    type HappyAgentTeamDetailsDialogProps,
    type HappyAgentTeamDraftView,
    type HappyAgentTeamKindView,
    type HappyAgentTeamNestedRow,
    type HappyAgentTeamPageProps,
    type HappyAgentTeamPermissionRow,
    type HappyAgentTeamPersonRow,
    type HappyAgentTeamPickDialogProps,
    type HappyAgentTeamRow,
    type HappyAgentTeamsChoiceFieldsProps,
    type HappyAgentTeamsSettingsProps,
} from "./pages/settings/HappyAgentTeamsSettings";
export {
    HappyAgentPoliciesSettings,
    type HappyAgentPoliciesSettingsProps,
    type HappyAgentPolicyDialog,
    type HappyAgentPolicyFilter,
    type HappyAgentPolicyRow,
} from "./pages/settings/HappyAgentPoliciesSettings";
export {
    HappyAgentPolicyDeleteDialog,
    HappyAgentPolicyDetailsDialog,
    HappyAgentPolicyEditorDialog,
    type HappyAgentPolicyDeleteDialogProps,
    type HappyAgentPolicyDetailsDialogProps,
    type HappyAgentPolicyEditorDialogProps,
} from "./pages/settings/HappyAgentPolicyDialogs";
export {
    HappyAgentPolicyCheckDialog,
    type HappyAgentPolicyCheckDialogProps,
} from "./pages/settings/HappyAgentPolicyCheckDialog";
export {
    happyAgentPolicyActionText,
    happyAgentPolicyActionViews,
    HappyAgentPolicyBadge,
    HappyAgentPolicySection,
    type HappyAgentPolicyActionView,
    type HappyAgentPolicyBadgeProps,
    type HappyAgentPolicyNotice,
    type HappyAgentPolicySectionProps,
} from "./pages/settings/HappyAgentPolicyNotices";
export {
    happyAgentPolicyDraftCreate,
    happyAgentPolicyDraftOf,
    type HappyAgentPolicyDraft,
} from "./pages/settings/happyAgentPolicyDraft";
export {
    HAPPY_AGENT_REPOSITORY_CREDENTIAL_NONE,
    HappyAgentRepositoriesSettings,
    HappyAgentRepositoryAddDialog,
    HappyAgentRepositoryDeleteDialog,
    HappyAgentRepositoryDialog,
    type HappyAgentRepositoriesSettingsProps,
    type HappyAgentRepositoryAddDialogProps,
    type HappyAgentRepositoryCheck,
    type HappyAgentRepositoryCredentialOption,
    type HappyAgentRepositoryDeleteDialogProps,
    type HappyAgentRepositoryDialogProps,
    type HappyAgentRepositorySectionId,
    type HappyAgentRepositoryPlugin,
    type HappyAgentRepositoryRow,
} from "./pages/settings/HappyAgentRepositoriesSettings";
export {
    HappyAgentOnboardingSettings,
    type HappyAgentOnboardingRequirementChoice,
    type HappyAgentOnboardingSettingsProps,
    type HappyAgentOnboardingStepRow,
    type HappyAgentTaskAutoArchiveRow,
} from "./pages/settings/HappyAgentOnboardingSettings";
export type {
    HappyAgentPaymentSubscriptionRow,
    HappyAgentPaymentSubscriptionsProps,
} from "./pages/settings/HappyAgentPaymentSubscriptions";
export {
    HappyAgentPaymentsSettings,
    type HappyAgentPaymentsLedgerRow,
    type HappyAgentPaymentsSettingsProps,
} from "./pages/settings/HappyAgentPaymentsSettings";
export {
    HappyAgentComputeMachineAddDialog,
    HappyAgentComputeMachineDeleteDialog,
    HappyAgentComputeMachineDialog,
    HappyAgentComputeSettings,
    type HappyAgentComputeAccessName,
    type HappyAgentComputeAddAccess,
    type HappyAgentComputeInstallView,
    type HappyAgentComputeJoinRequestRow,
    type HappyAgentComputeMachineAddDialogProps,
    type HappyAgentComputeMachineAddDraft,
    type HappyAgentComputeMachineAddStage,
    type HappyAgentComputeMachineAgentRow,
    type HappyAgentComputeMachineDeleteDialogProps,
    type HappyAgentComputeMachineDialogProps,
    type HappyAgentComputeMachineSectionId,
    type HappyAgentComputeMachineEditDraft,
    type HappyAgentComputeMachineRow,
    type HappyAgentComputeMachineRowStatus,
    type HappyAgentComputeSettingsProps,
    type HappyAgentComputeSystemName,
} from "./pages/settings/HappyAgentComputeSettings";
export { HappyAgentTeamComputersDialog } from "./pages/settings/HappyAgentTeamComputersDialog";
export {
    HappyAgentComputeSandboxes,
    HappyAgentComputeSandboxStopDialog,
    type HappyAgentComputeSandboxesProps,
    type HappyAgentComputeSandboxIdleLimit,
    type HappyAgentComputeSandboxRow,
    type HappyAgentComputeSandboxState,
    type HappyAgentComputeSandboxStopDialogProps,
    type HappyAgentComputeSandboxTierRow,
} from "./pages/settings/HappyAgentComputeSandboxes";
export {
    HappyAgentTunnelAddDialog,
    HappyAgentTunnelRemoveDialog,
    HappyAgentTunnelRouteAddDialog,
    HappyAgentTunnelRouteRemoveDialog,
    HappyAgentTunnelsSettings,
    type HappyAgentTunnelAddDialogProps,
    type HappyAgentTunnelAddStage,
    type HappyAgentTunnelConfirmDialogProps,
    type HappyAgentTunnelRenameView,
    type HappyAgentTunnelSectionId,
    type HappyAgentTunnelRouteAddDialogProps,
    type HappyAgentTunnelRouteDraftView,
    type HappyAgentTunnelRouteRow,
    type HappyAgentTunnelRow,
    type HappyAgentTunnelsSettingsProps,
} from "./pages/settings/HappyAgentTunnelsSettings";
export {
    HappyAgentDevicesSettings,
    type HappyAgentDeviceKind,
    type HappyAgentDeviceRow,
    type HappyAgentDevicesSettingsProps,
} from "./pages/settings/HappyAgentDevicesSettings";
export {
    HappyAgentSkillPage,
    HappyAgentSkillsSettings,
    type HappyAgentSkillFileRow,
    type HappyAgentSkillFilesView,
    type HappyAgentSkillPageProps,
    type HappyAgentSkillRow,
    type HappyAgentSkillsSection,
    type HappyAgentSkillsSettingsProps,
} from "./pages/settings/HappyAgentSkillsSettings";
export {
    HappyAgentThisComputerSettings,
    type HappyAgentThisComputerSettingsProps,
    type HappyAgentThisComputerSettingsState,
} from "./pages/settings/HappyAgentThisComputerSettings";
export {
    HappyAgentAiProviders,
    type HappyAgentAiProviderGroup,
    type HappyAgentAiProvidersProps,
} from "./pages/settings/HappyAgentAiProviders";
export {
    HappyAgentCloudAccounts,
    happyAgentCloudColumns,
    happyAgentCloudKeyStatus,
    happyAgentCloudPoolDetail,
    happyAgentCloudPoolSummary,
    type HappyAgentCloudAccount,
    type HappyAgentCloudAccountAuth,
    type HappyAgentCloudAccountsProps,
    type HappyAgentCloudSection,
    type HappyAgentCloudAccountWindow,
    type HappyAgentCloudPool,
    type HappyAgentCloudPoolWindow,
    type HappyAgentCloudWindowId,
} from "./pages/settings/HappyAgentCloudAccounts";
export {
    HappyAgentCloudResetDialog,
    type HappyAgentCloudResetDialogProps,
} from "./pages/settings/HappyAgentCloudResetDialog";
export {
    HappyAgentAiProviderDialogs,
    type HappyAgentAiProviderAction,
    type HappyAgentAiProviderCredentialRow,
    type HappyAgentAiProviderDialogsProps,
} from "./pages/settings/HappyAgentAiProviderDialogs";
export {
    HAPPY_AGENT_PROVIDER_ENDPOINT_VENDORS,
    HappyAgentProviderAddDialog,
    HappyAgentProviderTokenDialog,
    type HappyAgentProviderAddDestination,
    type HappyAgentProviderAddDestinationOption,
    type HappyAgentProviderAddDialogProps,
    type HappyAgentProviderAddFlow,
    type HappyAgentProviderAddFormProps,
    type HappyAgentProviderTokenDialogProps,
    type HappyAgentProviderKeyVendor,
} from "./pages/settings/HappyAgentProviderAddDialog";
export {
    HappyAgentAccountAddDialog,
    HappyAgentPluginProviderDialog,
    type HappyAgentPluginProviderDialogProps,
    type HappyAgentAccountAddDialogProps,
} from "./pages/settings/HappyAgentAccountAddDialog";
export {
    HappyAgentProviderAuthSelect,
    HappyAgentProviderConnectionDialog,
    HappyAgentProviderHeadersEditor,
    HappyAgentProviderSupportsImages,
    type HappyAgentProviderAuth,
    type HappyAgentProviderConnection,
    type HappyAgentProviderConnectionChange,
    type HappyAgentProviderEndpointVendor,
    type HappyAgentProviderHeader,
    type HappyAgentProviderHeaderRow,
} from "./pages/settings/HappyAgentProviderConnectionFields";
export {
    HappyAgentFileTierSettings,
    type HappyAgentFileTierMoveDirection,
    type HappyAgentFileTierRow,
    type HappyAgentFileTierSettingsProps,
} from "./pages/settings/HappyAgentFileTierSettings";
export {
    HappyAgentSecretSettings,
    type HappyAgentSecretCreateInput,
    type HappyAgentSecretRow,
    type HappyAgentSecretSettingsProps,
} from "./pages/settings/HappyAgentSecretSettings";
export { SecretValueField, type SecretValueFieldProps } from "./SecretValueField";
export {
    HappyAgentClusterSecretSettings,
    type HappyAgentClusterSecretAgent,
    type HappyAgentClusterSecretDialog,
    type HappyAgentClusterSecretRow,
    type HappyAgentClusterSecretSettingsProps,
} from "./pages/settings/HappyAgentClusterSecretSettings";
export {
    HappyAgentClusterSecretCreateDialog,
    HappyAgentClusterSecretDeleteDialog,
    HappyAgentClusterSecretEditDialog,
    HappyAgentClusterSecretMoveDialog,
    type HappyAgentClusterSecretCreateDialogProps,
    type HappyAgentClusterSecretMoveDialogProps,
    type HappyAgentClusterSecretOwnerMove,
    type HappyAgentClusterSecretDeleteDialogProps,
    type HappyAgentClusterSecretEditDialogProps,
    type HappyAgentClusterSecretSectionId,
} from "./pages/settings/HappyAgentClusterSecretDialogs";
export { HappyAgentClusterOidcTrustPanel } from "./pages/settings/HappyAgentClusterOidcTrustPanel";
export {
    HappyAgentClusterSecretCodePanel,
    type HappyAgentClusterSecretCode,
    type HappyAgentClusterSecretCodeSource,
} from "./pages/settings/HappyAgentClusterSecretCodePanel";
export {
    happyAgentClusterSecretDraftCreate,
    type HappyAgentClusterSecretScope,
    type HappyAgentClusterSecretCreateDraft,
    type HappyAgentClusterSecretCreateInput,
    type HappyAgentClusterSecretDetails,
    type HappyAgentClusterSecretOwner,
    type HappyAgentClusterSecretType,
    type HappyAgentClusterSecretUpdateInput,
    type HappyAgentClusterSecretValueDraft,
} from "./pages/settings/happyAgentClusterSecretDraft";
export {
    happyAgentClusterSecretClockAt,
    type HappyAgentClusterSecretClock,
} from "./pages/settings/happyAgentClusterSecretExpiry";
export {
    HappyCloudWebSettings,
    type HappyCloudWebSettingsProps,
} from "./pages/settings/HappyCloudWebSettings";
export {
    HappyAgentSecretCreateDialog,
    type HappyAgentSecretCreateDialogProps,
    type HappyAgentSecretCreateDraft,
    type HappyAgentSecretVariableDraft,
} from "./pages/settings/HappyAgentSecretCreateDialog";
export {
    HappyAgentProfileSettings,
    type HappyAgentProfileSettingsPhoto,
    type HappyAgentProfileSettingsProps,
} from "./pages/settings/HappyAgentProfileSettings";
export {
    HappyAgentStatusSettings,
    type HappyAgentStatusSettingsProps,
} from "./pages/settings/HappyAgentStatusSettings";
export {
    HappyAgentLocationSettings,
    type HappyAgentLocationSettingsProps,
} from "./pages/settings/HappyAgentLocationSettings";
export {
    HappyAgentStateSettings,
    type HappyAgentStateDocument,
    type HappyAgentStateSettingsProps,
} from "./pages/settings/HappyAgentStateSettings";
export {
    HappyAgentUsageSettings,
    type HappyAgentUsageSettingsProps,
    type HappyAgentUsageProviderRow,
} from "./pages/settings/HappyAgentUsageSettings";
export {
    HappyAgentTeamActivitySettings,
    type HappyAgentTeamActivityMember,
    type HappyAgentTeamActivitySettingsProps,
    type HappyAgentTeamActivityMetric,
    type HappyAgentTeamActivityVendor,
} from "./pages/settings/HappyAgentTeamActivitySettings";
export {
    UsageActivityGrid,
    type UsageActivityDay,
    type UsageActivityGridProps,
} from "./UsageActivityGrid";
export { providerAccountName } from "./pages/settings/providerAccountName";
export { ConnectionShell, type ConnectionShellItem } from "./ConnectionShell";
export { ConnectionSurface } from "./ConnectionSurface";
export {
    WorkFloaty,
    type WorkFloatyMark,
    type WorkFloatyProps,
    type WorkFloatyRow,
    type WorkFloatyTrailing,
} from "./WorkFloaty";
export { ChangeStats, type ChangeStatsProps } from "./ChangeStats";
export { FileChangeDiff, type FileChangeDiffProps } from "./FileChangeDiff";
export { ConversationSummaryRow, type ConversationSummaryRowProps } from "./ConversationSummaryRow";
export { InvalidMessageLine, type InvalidMessageLineProps } from "./InvalidMessageLine";
export {
    PersonOpenButton,
    PersonOpenContext,
    usePersonOpen,
    type PersonOpenButtonProps,
} from "./PersonOpen";
export {
    ServiceMessageLine,
    type ServiceMessageLineProps,
    type ServiceMessageLineSubject,
} from "./ServiceMessageLine";
export {
    DataDisclosure,
    type DataDisclosureGroup,
    type DataDisclosureProps,
} from "./DataDisclosure";
export {
    HappyAgentSystemMonitorSurfacePage,
    type HappyAgentSystemMonitorSurfacePageProps,
} from "./pages/surfaces/HappyAgentSystemMonitorSurfacePage";
export {
    localAgoTime,
    localAgoTimeChangedAt,
    localClockTime,
    localDayTime,
    localListTime,
} from "./localTime";

export { CloudWebSignInScreen, type CloudWebSignInScreenProps } from "./CloudWebSignInScreen";
export {
    CloudWebServerPage,
    type CloudWebServer,
    type CloudWebPerson,
    type CloudWebServerPageDevice,
    type CloudWebServerPageProps,
} from "./CloudWebServerPage";
export { OpenInAppPill, type OpenInAppPillProps } from "./OpenInAppPill";
export {
    GenUiArtifact,
    type GenUiClusterSecretForm,
    type GenUiClusterSecretHost,
    type GenUiComputeApprovalHost,
    type GenUiHandbookHost,
    type GenUiPluginHost,
    type GenUiSecretForm,
    type GenUiSecretHost,
    type GenUiTeamComputersHost,
} from "./genUi/GenUiArtifact";
export type { GenUiInlineHost } from "./pages/artifacts/genUiInlineHost";
export { HAPPY_AGENT_SETTING_IDS, type HappyAgentSettingId } from "./happyAgentSettingIds";
export type { HappyAgentLinkedSetting } from "./happyAgentSettingLink";
export { messageSettingsPageFromHref } from "./messageReferences";
export {
    GenUiMessage,
    type GenUiMessageFormRequests,
    type GenUiMessageForms,
    type GenUiMessageHost,
} from "./genUi/GenUiMessage";
export type { GenUiFormHost } from "./genUi/genUiFormContext";
export {
    GenUiRenderView,
    type GenUiActionHandler,
    type GenUiRenderViewProps,
} from "./genUi/GenUiRenderView";
export {
    genUiActionsServed,
    genUiRenderParse,
    genUiRenderParseText,
    type GenUiAction,
    type GenUiActionType,
    type GenUiClusterSecretPrefill,
    type GenUiRenderDocument,
    type GenUiSecretPrefill,
} from "./genUi/genUiRender";
export {
    HappyAgentSpacesPage,
    type HappyAgentSpacesPageProps,
} from "./pages/spaces/HappyAgentSpacesPage";
export {
    HappyAgentSpaceViewer,
    SpaceManagement,
    type SpaceManagementProps,
    type HappyAgentSpaceViewerProps,
} from "./pages/spaces/HappyAgentSpaceViewer";
export {
    HappyAgentShareDialog,
    type HappyAgentShareDialogProps,
} from "./pages/shares/HappyAgentShareDialog";
export {
    HappyAgentPeopleShareDialog,
    type HappyAgentPeopleShareDialogProps,
} from "./pages/shares/HappyAgentPeopleShareDialog";
export {
    HappyAgentWidgetCard,
    HappyAgentWidgetCreateCard,
    HappyAgentWidgetRemoved,
    happyAgentWidgetActions,
    type HappyAgentWidgetCardPlacement,
    type HappyAgentWidgetCardProps,
    type HappyAgentWidgetCreateCardProps,
    type HappyAgentWidgetRemovedProps,
} from "./HappyAgentWidgetCard";
export { happyAgentWidgetCoreLoad } from "./widgetCore";
export {
    happyAgentWidgetFilePersistence,
    happyAgentWidgetFilesErase,
    happyAgentWidgetPageStylePersistence,
    happyAgentWidgetPreamblePersistence,
} from "./widgetPersistence";
export {
    HappyAgentProjectOverview,
    type HappyAgentProjectOverviewCard,
    type HappyAgentProjectOverviewProps,
    type HappyAgentProjectOverviewSize,
} from "./pages/projectOverview/HappyAgentProjectOverview";
export {
    HappyAgentProjectOverviewPicker,
    type HappyAgentProjectOverviewPick,
} from "./pages/projectOverview/HappyAgentProjectOverviewPicker";
export {
    HappyAgentProjectInbox,
    type HappyAgentProjectInboxHost,
    type HappyAgentProjectInboxProps,
} from "./pages/projectInbox/HappyAgentProjectInbox";
export type { HappyAgentProjectDecisionActions } from "./pages/projectInbox/HappyAgentProjectDecisions";
export {
    HappyAgentWidgetsPage,
    type HappyAgentWidgetsPageEntry,
    type HappyAgentWidgetsPageProps,
} from "./pages/widgets/HappyAgentWidgetsPage";
export {
    HappyAgentMemoryPage,
    type HappyAgentMemoryPageEntity,
    type HappyAgentMemoryPageProps,
    type HappyAgentMemoryPageView,
} from "./pages/memory/HappyAgentMemoryPage";
export { conversationWidget, type ConversationWidgets } from "./conversationWidget";

export {
    ENTITY_EDIT_MENU_ID,
    type EntityEdit,
    EntityEditButton,
    EntityEditContext,
    EntityEditMenu,
    entityEditMenuItem,
    type EntityEditPoint,
    type EntityEditSubject,
} from "./EntityEdit";
export { ShareOpenContext } from "./ShareOpenContext";
export { SHARE_MENU_ID, ShareButton, shareMenuItem } from "./shareMenu";
export { SetupActivityContext, type SetupActivity, type SetupOption } from "./SetupActivity";
