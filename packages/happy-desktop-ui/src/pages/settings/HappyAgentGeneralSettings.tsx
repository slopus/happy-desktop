import type {
    ChatPanelSnapshot,
    HappyAgentCompletionSound,
    HappyAgentMessageSound,
    HappyAgentMenusSnapshot,
    HappyAgentNewSessionStart,
    HappyAgentPermissionMode,
    Hotkey,
} from "happy-desktop-state";
import { hotkeyCaps } from "happy-desktop-state";
import { LOCALE_NATIVE_NAMES, LOCALES, t, type Locale } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { ComposerModelControl, type ComposerModelControlProps } from "../../ComposerModelControl";
import { FormRow } from "../../FormRow";
import { HappyAgentSessionControls } from "../../HappyAgentSessionControls";
import { HotkeyField } from "../../HotkeyField";
import { SegmentedControl } from "../../SegmentedControl";
import { Select } from "../../Select";
import { Spinner } from "../../Spinner";
import { sidebarThemeOptions, type SidebarThemeOption } from "../../SidebarFooter";
import { SIDEBAR_KEEP_AWAKE_OPTIONS, type SidebarKeepAwakeMode } from "../../SidebarKeepAwakeMenu";
import { Switch } from "../../Switch";
import { HappyAgentProductAnalyticsSettings } from "./HappyAgentProductAnalyticsSettings";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import {
    HappyAgentVersionsSettings,
    type HappyAgentVersionsSettingsProps,
} from "./HappyAgentVersionsSettings";

export type HappyAgentAppearanceChoice =
    | "system"
    | "light"
    | "dark"
    | "midnight"
    | `custom:${string}`;
export type HappyAgentScrollbarVisibilityChoice = "always" | "automatic";
/** Where a clicked web link opens: the side panel's browser tab, or the machine's browser. */
export type HappyAgentLinkOpenPlacementChoice = "panel" | "browser";

export type HappyAgentLanguageChoice = "system" | Locale;

export type HappyAgentGeneralSettingsProps = {
    /**
     * The window's language: what the person chose, the language `system`
     * resolves to, and how to choose. Absent where the host keeps no choice.
     */
    language?: {
        readonly preference: HappyAgentLanguageChoice;
        readonly systemLocale: Locale;
        readonly onChange: (preference: HappyAgentLanguageChoice) => void;
    };
    appearance: HappyAgentAppearanceChoice;
    appearanceModes?: readonly HappyAgentAppearanceChoice[];
    /** The person's saved themes on this server, offered by name after the built-in ones. */
    appearanceThemes?: readonly SidebarThemeOption[];
    /** Says which setting decides the theme when it is not the default one. */
    appearanceSource?: string;
    /**
     * Whether the theme is kept for this device alone; absent where the app
     * cannot be told apart from the person's other devices.
     */
    appearanceDeviceOnly?: boolean;
    onAppearanceDeviceOnlyChange?: (deviceOnly: boolean) => void;
    scrollbarVisibility: HappyAgentScrollbarVisibilityChoice;
    linkOpenPlacement: HappyAgentLinkOpenPlacementChoice;
    /**
     * The model and effort a new session starts on, in the composer's own model
     * pill; while `newSessionStart` is `lastStarted`, starting a new session
     * replaces both with that session's. Its account headers are read-only: a
     * new session runs on the account last picked in a model menu. Absent once
     * the catalog failed.
     */
    defaultModel?: ComposerModelControlProps;
    /** Whether a new session follows the last one started or stays on the default model. */
    newSessionStart: HappyAgentNewSessionStart;
    /** Absent when the server chooses the model for new sessions. */
    onNewSessionStartChange?: (start: HappyAgentNewSessionStart) => void;
    /**
     * The default model's menus, whose access list the composer's own access
     * picker shows; absent until the catalog is read.
     */
    defaultAccessMenus?: HappyAgentMenusSnapshot;
    /** Set while the catalog is still being read, so the pickers say so. */
    loading?: boolean;
    error?: string;
    /** Why daemon-backed defaults cannot currently be changed. Appearance remains local. */
    unavailable?: string;
    /** Whether active session, project, and workspace titles shimmer. */
    titleShimmerEnabled: boolean;
    /**
     * Animated avatars: placeholders move as their shaders instead of showing
     * their stills. Absent where the host keeps no such choice, which offers
     * no control.
     */
    avatarsAnimated?: boolean;
    onAvatarsAnimatedChange?: (animated: boolean) => void;
    /**
     * Group tool calls: a run of tool calls is one transcript line. Absent
     * where the host keeps no such choice, which offers no control.
     */
    toolCallsGrouped?: boolean;
    onToolCallsGroupedChange?: (grouped: boolean) => void;
    /**
     * Whether the sidebar leaves out every connection's Projects section. Absent
     * where the host keeps no such choice, which offers no control.
     */
    projectsHidden?: boolean;
    onProjectsHiddenChange?: (hidden: boolean) => void;
    /** Whether subtasks are left out of the sidebar; kept with the reader's account. */
    subtasksHidden?: boolean;
    onSubtasksHiddenChange?: (hidden: boolean) => void;
    /** Whether others see what the reader read; kept with the reader's account. */
    sendReceipts?: boolean;
    onSendReceiptsChange?: (send: boolean) => void;
    /** "Show in status bar" switches; absent where the host keeps no such choice. */
    statusBar?: {
        themeShown: boolean;
        keepAwakeShown: boolean;
        onThemeShownChange: (shown: boolean) => void;
        onKeepAwakeShownChange: (shown: boolean) => void;
    };
    /** When the computer is kept from sleeping; absent where the host cannot. */
    keepAwake?: SidebarKeepAwakeMode;
    onKeepAwakeChange?: (mode: SidebarKeepAwakeMode) => void;
    /** The floating chat panel; absent where the host has none, which is all but macOS. */
    chatPanel?: ChatPanelSnapshot & {
        /** The name the server on screen gives the bot the panel opens. */
        readonly chiefName: string;
        readonly onEnabledChange: (enabled: boolean) => void;
        readonly onHotkeyChange: (hotkey: Hotkey) => void;
        readonly onHotkeyRecordingChange: (recording: boolean) => void;
    };
    /**
     * When this connection chimes for a finished conversation. Absent where the
     * host plays no sound, which offers no control.
     */
    completionSound?: HappyAgentCompletionSound;
    onCompletionSoundChange?: (sound: HappyAgentCompletionSound) => void;
    /**
     * When a message from another person in a channel or direct message makes
     * a sound. Absent where the host plays no sound, which offers no control.
     */
    messageSound?: HappyAgentMessageSound;
    onMessageSoundChange?: (sound: HappyAgentMessageSound) => void;
    /**
     * Whether the app icon counts the conversations waiting for the reader.
     * Absent where the host has no icon to mark, which offers no control.
     */
    dockBadgeShown?: boolean;
    onDockBadgeShownChange?: (shown: boolean) => void;
    /**
     * Whether subtask rows in the sidebar wear their unread dots and count
     * toward the badge. Absent where the host keeps no such choice, which
     * offers no control.
     */
    subtaskUnreadShown?: boolean;
    onSubtaskUnreadShownChange?: (shown: boolean) => void;
    /** Whether this window sends product analytics events. Absent where the host sends none. */
    usageAnalyticsEnabled?: boolean;
    /** The host refused to keep the last analytics choice. */
    usageAnalyticsSaveFailed?: boolean;
    onUsageAnalyticsChange?: (enabled: boolean) => void;
    /** Versions and updates of this app and the open server; absent where the host reports none. */
    versions?: HappyAgentVersionsSettingsProps;
    onAppearanceChange: (appearance: HappyAgentAppearanceChoice) => void;
    onScrollbarVisibilityChange: (visibility: HappyAgentScrollbarVisibilityChoice) => void;
    onLinkOpenPlacementChange: (placement: HappyAgentLinkOpenPlacementChoice) => void;
    onTitleShimmerChange: (enabled: boolean) => void;
    onPermissionModeChange: (mode: HappyAgentPermissionMode) => void;
};

function keepAwakeOptions() {
    return SIDEBAR_KEEP_AWAKE_OPTIONS.map(({ mode, label }) => ({
        value: mode,
        label,
    }));
}

function statusBarRow(
    id: string,
    label: string,
    ariaLabel: string,
    shown: boolean,
    onChange: (shown: boolean) => void,
) {
    return (
        <FormRow
            control={
                <Switch
                    aria-label={ariaLabel}
                    checked={shown}
                    id={`happy-agent-settings-status-bar-${id}`}
                    onChange={onChange}
                    size="small"
                />
            }
            htmlFor={`happy-agent-settings-status-bar-${id}`}
            label={label}
        />
    );
}

function scrollbarSegments() {
    const words = t().settingsGeneral.general;
    return [
        { value: "automatic", label: words.scrollbarAutomatic },
        { value: "always", label: words.scrollbarAlways },
    ];
}

function completionSoundSegments() {
    const words = t().settingsGeneral.general;
    return [
        { value: "always", label: words.soundAlways },
        { value: "focused", label: words.soundWhenFocused },
        { value: "never", label: words.soundNever },
    ];
}

function messageSoundSegments() {
    const words = t().settingsGeneral.general;
    return [
        { value: "always", label: words.soundAlways },
        { value: "unfocused", label: words.soundWhenNotFocused },
        { value: "never", label: words.soundNever },
    ];
}

function newSessionStartSegments() {
    const words = t().settingsGeneral.general;
    return [
        { value: "lastStarted", label: words.startLastSession },
        { value: "default", label: words.startDefaultModel },
    ];
}

function linkOpenSegments() {
    const words = t().settingsGeneral.general;
    return [
        { value: "panel", label: words.linkSidePanel },
        { value: "browser", label: words.linkBrowser },
    ];
}

/** The floating chat panel's rows: whether it opens, and the hotkey that opens it. */
function chatPanelSection(panel: NonNullable<HappyAgentGeneralSettingsProps["chatPanel"]>) {
    const words = t().settingsGeneral.general;
    const refused = panel.enabled && panel.hotkeyStatus === "unavailable";
    const hotkey = hotkeyCaps(panel.hotkey);
    return (
        <HappyAgentSettingsSection title={words.chatPanel}>
            <FormRow
                control={
                    <Switch
                        aria-label={words.chatPanelOpen({ name: panel.chiefName })}
                        checked={panel.enabled}
                        id="happy-agent-settings-chat-panel"
                        onChange={panel.onEnabledChange}
                        size="small"
                    />
                }
                description={words.chatPanelOpenDescription}
                htmlFor="happy-agent-settings-chat-panel"
                label={words.chatPanelOpen({ name: panel.chiefName })}
            />
            <FormRow
                control={
                    <HotkeyField
                        aria-label={words.hotkeyChange({ hotkey })}
                        data-testid="happy-agent-settings-chat-panel-hotkey"
                        disabled={!panel.enabled}
                        invalid={refused}
                        onChange={panel.onHotkeyChange}
                        onRecordingChange={panel.onHotkeyRecordingChange}
                        value={panel.hotkey}
                    />
                }
                description={
                    refused ? words.hotkeyUnavailable({ hotkey }) : words.chatPanelHotkeyDescription
                }
                label={words.chatPanelHotkey}
            />
        </HappyAgentSettingsSection>
    );
}

/** The language picker: the platform's language first, then each language by its own name. */
function languageRow(language: NonNullable<HappyAgentGeneralSettingsProps["language"]>) {
    const words = t().common.language;
    return (
        <FormRow
            control={
                <Select
                    aria-label={words.title}
                    onValueChange={(value) => language.onChange(value as HappyAgentLanguageChoice)}
                    options={[
                        {
                            value: "system",
                            label: words.systemWith({
                                language: LOCALE_NATIVE_NAMES[language.systemLocale],
                            }),
                        },
                        ...LOCALES.map((locale) => ({
                            value: locale,
                            label: LOCALE_NATIVE_NAMES[locale],
                        })),
                    ]}
                    size="small"
                    value={language.preference}
                />
            }
            description={words.description}
            label={words.title}
        />
    );
}

/**
 * The General category: how the window looks, and what a new session on this
 * machine starts with. The model list is the daemon's catalog, so the picker
 * names one model rather than a per-provider matrix of defaults — the providers
 * already decide which models exist.
 */
export function HappyAgentGeneralSettings(props: HappyAgentGeneralSettingsProps) {
    const appearanceOptions = sidebarThemeOptions(props.appearanceModes, props.appearanceThemes);
    const words = t().settingsGeneral.general;
    return (
        <>
            {props.error ? (
                <Banner tone="danger" title={words.modelsUnavailable}>
                    {props.error}
                </Banner>
            ) : null}
            {props.unavailable ? (
                <Banner tone="neutral" title={words.reconnecting}>
                    {props.unavailable}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection title={words.appearance}>
                {props.language ? languageRow(props.language) : null}
                <FormRow
                    control={
                        props.appearanceThemes !== undefined &&
                        props.appearanceThemes.length > 0 ? (
                            <Select
                                aria-label={words.theme}
                                onValueChange={(value) =>
                                    props.onAppearanceChange(value as HappyAgentAppearanceChoice)
                                }
                                options={appearanceOptions.map(({ mode, label }) => ({
                                    value: mode,
                                    label,
                                }))}
                                size="small"
                                value={props.appearance}
                            />
                        ) : (
                            <SegmentedControl
                                onChange={(value) =>
                                    props.onAppearanceChange(value as HappyAgentAppearanceChoice)
                                }
                                segments={appearanceOptions.map(({ mode, label }) => ({
                                    value: mode,
                                    label,
                                }))}
                                size="small"
                                value={props.appearance}
                            />
                        )
                    }
                    {...(props.appearanceSource ? { description: props.appearanceSource } : {})}
                    label={words.theme}
                />
                {props.appearanceDeviceOnly !== undefined &&
                props.onAppearanceDeviceOnlyChange !== undefined ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label={words.deviceOnly}
                                checked={props.appearanceDeviceOnly}
                                id="happy-agent-settings-theme-device-only"
                                onChange={props.onAppearanceDeviceOnlyChange}
                                size="small"
                            />
                        }
                        description={words.deviceOnlyDescription}
                        htmlFor="happy-agent-settings-theme-device-only"
                        label={words.deviceOnly}
                    />
                ) : null}
                {props.statusBar
                    ? statusBarRow(
                          "theme",
                          words.themeInStatusBar,
                          words.showThemeInStatusBar,
                          props.statusBar.themeShown,
                          props.statusBar.onThemeShownChange,
                      )
                    : null}
                <FormRow
                    control={
                        <SegmentedControl
                            onChange={(value) =>
                                props.onScrollbarVisibilityChange(
                                    value as HappyAgentScrollbarVisibilityChoice,
                                )
                            }
                            segments={scrollbarSegments()}
                            size="small"
                            value={props.scrollbarVisibility}
                        />
                    }
                    description={words.scrollbarsDescription}
                    label={words.scrollbars}
                />
                <FormRow
                    control={
                        <Switch
                            aria-label={words.shimmer}
                            checked={props.titleShimmerEnabled}
                            id="happy-agent-settings-title-shimmer"
                            onChange={props.onTitleShimmerChange}
                            size="small"
                        />
                    }
                    description={words.shimmerDescription}
                    htmlFor="happy-agent-settings-title-shimmer"
                    label={words.shimmer}
                />
                {props.onAvatarsAnimatedChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label={words.avatarsAnimated}
                                checked={props.avatarsAnimated === true}
                                id="happy-agent-settings-avatars-animated"
                                onChange={props.onAvatarsAnimatedChange}
                                size="small"
                            />
                        }
                        description={words.avatarsAnimatedDescription}
                        htmlFor="happy-agent-settings-avatars-animated"
                        label={words.avatarsAnimated}
                    />
                ) : null}
                {props.onToolCallsGroupedChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label={words.toolCallsGrouped}
                                checked={props.toolCallsGrouped === true}
                                id="happy-agent-settings-tool-calls-grouped"
                                onChange={props.onToolCallsGroupedChange}
                                size="small"
                            />
                        }
                        description={words.toolCallsGroupedDescription}
                        htmlFor="happy-agent-settings-tool-calls-grouped"
                        label={words.toolCallsGrouped}
                    />
                ) : null}
                {props.onProjectsHiddenChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label={words.projectsHidden}
                                checked={props.projectsHidden === true}
                                id="happy-agent-settings-projects-hidden"
                                onChange={props.onProjectsHiddenChange}
                                size="small"
                            />
                        }
                        description={words.projectsHiddenDescription}
                        htmlFor="happy-agent-settings-projects-hidden"
                        label={words.projectsHidden}
                    />
                ) : null}
                {props.onSubtasksHiddenChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label={words.subtasksHidden}
                                checked={props.subtasksHidden === true}
                                id="happy-agent-settings-subtasks-hidden"
                                onChange={props.onSubtasksHiddenChange}
                                size="small"
                            />
                        }
                        description={words.subtasksHiddenDescription}
                        htmlFor="happy-agent-settings-subtasks-hidden"
                        label={words.subtasksHidden}
                    />
                ) : null}
            </HappyAgentSettingsSection>
            {props.onSendReceiptsChange ? (
                <HappyAgentSettingsSection title={words.privacy}>
                    <FormRow
                        control={
                            <Switch
                                aria-label={words.sendReceipts}
                                checked={props.sendReceipts === true}
                                id="happy-agent-settings-send-receipts"
                                onChange={props.onSendReceiptsChange}
                                size="small"
                            />
                        }
                        description={words.sendReceiptsDescription}
                        htmlFor="happy-agent-settings-send-receipts"
                        label={words.sendReceipts}
                    />
                </HappyAgentSettingsSection>
            ) : null}
            {props.chatPanel ? chatPanelSection(props.chatPanel) : null}
            {props.keepAwake && props.onKeepAwakeChange ? (
                <HappyAgentSettingsSection title={words.keepAwake}>
                    <FormRow
                        control={
                            <Box width={280}>
                                <Select
                                    aria-label={words.keepComputerAwake}
                                    fullWidth
                                    id="happy-agent-settings-keep-awake"
                                    onValueChange={(value) =>
                                        props.onKeepAwakeChange?.(value as SidebarKeepAwakeMode)
                                    }
                                    options={keepAwakeOptions()}
                                    size="small"
                                    value={props.keepAwake}
                                />
                            </Box>
                        }
                        description={words.keepComputerAwakeDescription}
                        htmlFor="happy-agent-settings-keep-awake"
                        label={words.keepComputerAwake}
                    />
                    {props.statusBar
                        ? statusBarRow(
                              "keep-awake",
                              words.keepAwakeInStatusBar,
                              words.showKeepAwakeInStatusBar,
                              props.statusBar.keepAwakeShown,
                              props.statusBar.onKeepAwakeShownChange,
                          )
                        : null}
                </HappyAgentSettingsSection>
            ) : null}
            {(props.completionSound && props.onCompletionSoundChange) ||
            (props.messageSound && props.onMessageSoundChange) ||
            props.onDockBadgeShownChange ||
            props.onSubtaskUnreadShownChange ? (
                <HappyAgentSettingsSection title={words.notifications}>
                    {props.completionSound && props.onCompletionSoundChange ? (
                        <FormRow
                            control={
                                <SegmentedControl
                                    aria-label={words.completionSound}
                                    onChange={(value) =>
                                        props.onCompletionSoundChange?.(
                                            value as HappyAgentCompletionSound,
                                        )
                                    }
                                    segments={completionSoundSegments()}
                                    size="small"
                                    value={props.completionSound}
                                />
                            }
                            description={words.completionSoundDescription}
                            label={words.completionSound}
                        />
                    ) : null}
                    {props.messageSound && props.onMessageSoundChange ? (
                        <FormRow
                            control={
                                <SegmentedControl
                                    aria-label={words.messageSound}
                                    onChange={(value) =>
                                        props.onMessageSoundChange?.(
                                            value as HappyAgentMessageSound,
                                        )
                                    }
                                    segments={messageSoundSegments()}
                                    size="small"
                                    value={props.messageSound}
                                />
                            }
                            description={words.messageSoundDescription}
                            label={words.messageSound}
                        />
                    ) : null}
                    {props.onDockBadgeShownChange ? (
                        <FormRow
                            control={
                                <Switch
                                    aria-label={words.unreadBadge}
                                    checked={props.dockBadgeShown === true}
                                    id="happy-agent-settings-dock-badge"
                                    onChange={props.onDockBadgeShownChange}
                                    size="small"
                                />
                            }
                            description={words.unreadBadgeDescription}
                            htmlFor="happy-agent-settings-dock-badge"
                            label={words.unreadBadge}
                        />
                    ) : null}
                    {props.onSubtaskUnreadShownChange ? (
                        <FormRow
                            control={
                                <Switch
                                    aria-label={words.subtaskUnread}
                                    checked={props.subtaskUnreadShown === true}
                                    id="happy-agent-settings-subtask-unread"
                                    onChange={props.onSubtaskUnreadShownChange}
                                    size="small"
                                />
                            }
                            description={words.subtaskUnreadDescription}
                            htmlFor="happy-agent-settings-subtask-unread"
                            label={words.subtaskUnread}
                        />
                    ) : null}
                </HappyAgentSettingsSection>
            ) : null}
            <HappyAgentSettingsSection title={words.links}>
                <FormRow
                    control={
                        <SegmentedControl
                            aria-label={words.openLinksIn}
                            onChange={(value) =>
                                props.onLinkOpenPlacementChange(
                                    value as HappyAgentLinkOpenPlacementChoice,
                                )
                            }
                            segments={linkOpenSegments()}
                            size="small"
                            value={props.linkOpenPlacement}
                        />
                    }
                    description={words.openLinksInDescription}
                    label={words.openLinksIn}
                />
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection
                description={words.newSessionsDescription}
                title={words.newSessions}
            >
                {props.onNewSessionStartChange ? (
                    <>
                        <FormRow
                            control={
                                <SegmentedControl
                                    aria-label={words.newSessionsStartOn}
                                    data-testid="happy-agent-settings-new-session-start"
                                    disabled={props.unavailable !== undefined}
                                    onChange={(value) =>
                                        props.onNewSessionStartChange?.(
                                            value as HappyAgentNewSessionStart,
                                        )
                                    }
                                    segments={newSessionStartSegments()}
                                    size="small"
                                    value={props.newSessionStart}
                                />
                            }
                            description={
                                props.newSessionStart === "lastStarted"
                                    ? words.startLastSessionDescription
                                    : words.startDefaultModelDescription
                            }
                            label={words.newSessionsStartOn}
                        />
                        <FormRow
                            control={
                                props.loading ? (
                                    <Box className="happy-agent-settings__pending">
                                        <Spinner size={16} />
                                        <span>{words.readingCatalog}</span>
                                    </Box>
                                ) : props.defaultModel ? (
                                    <ComposerModelControl
                                        {...props.defaultModel}
                                        data-testid="happy-agent-settings-default-model"
                                        disabled={
                                            props.defaultModel.disabled === true ||
                                            props.unavailable !== undefined
                                        }
                                    />
                                ) : null
                            }
                            description={
                                props.newSessionStart === "lastStarted"
                                    ? words.defaultModelFollowsDescription
                                    : words.defaultModelDescription
                            }
                            label={words.defaultModel}
                        />
                    </>
                ) : null}
                <FormRow
                    control={
                        <HappyAgentSessionControls
                            data-testid="happy-agent-settings-default-access"
                            disabled={
                                props.defaultAccessMenus === undefined ||
                                props.unavailable !== undefined
                            }
                            fields={["permission"]}
                            menuAlign="end"
                            menus={props.defaultAccessMenus}
                            onEffortChange={() => undefined}
                            onModelChange={() => undefined}
                            onPermissionModeChange={props.onPermissionModeChange}
                            onServiceTierChange={() => undefined}
                            variant="ghost"
                        />
                    }
                    description={words.defaultAccessDescription}
                    label={words.defaultAccess}
                />
            </HappyAgentSettingsSection>
            {props.versions ? <HappyAgentVersionsSettings {...props.versions} /> : null}
            {props.usageAnalyticsEnabled !== undefined && props.onUsageAnalyticsChange ? (
                <HappyAgentProductAnalyticsSettings
                    enabled={props.usageAnalyticsEnabled}
                    {...(props.usageAnalyticsSaveFailed ? { saveFailed: true } : {})}
                    onChange={props.onUsageAnalyticsChange}
                />
            ) : null}
        </>
    );
}
