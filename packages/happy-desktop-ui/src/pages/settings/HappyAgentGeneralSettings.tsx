import type {
    HappyAgentCompletionSound,
    HappyAgentMessageSound,
    HappyAgentMenusSnapshot,
    HappyAgentNewSessionStart,
    HappyAgentPermissionMode,
} from "happy-desktop-state";
import { LOCALE_NATIVE_NAMES, LOCALES, t, type Locale } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { ComposerModelControl, type ComposerModelControlProps } from "../../ComposerModelControl";
import { FormRow } from "../../FormRow";
import { HappyAgentSessionControls } from "../../HappyAgentSessionControls";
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

const keepAwakeOptions = SIDEBAR_KEEP_AWAKE_OPTIONS.map(({ mode, label }) => ({
    value: mode,
    label,
}));

function statusBarRow(
    id: string,
    label: string,
    shown: boolean,
    onChange: (shown: boolean) => void,
) {
    return (
        <FormRow
            control={
                <Switch
                    aria-label={`Show ${id} in status bar`}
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

const scrollbarSegments = [
    { value: "automatic", label: "Automatic" },
    { value: "always", label: "Always visible" },
];

const completionSoundSegments = [
    { value: "always", label: "Always" },
    { value: "focused", label: "When focused" },
    { value: "never", label: "Never" },
];

const messageSoundSegments = [
    { value: "always", label: "Always" },
    { value: "unfocused", label: "When not focused" },
    { value: "never", label: "Never" },
];

const newSessionStartSegments = [
    { value: "lastStarted", label: "Last session" },
    { value: "default", label: "Default model" },
];

const linkOpenSegments = [
    { value: "panel", label: "Side panel" },
    { value: "browser", label: "Browser" },
];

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
    return (
        <>
            {props.error ? (
                <Banner tone="danger" title="Models unavailable">
                    {props.error}
                </Banner>
            ) : null}
            {props.unavailable ? (
                <Banner tone="neutral" title="Happy Agent reconnecting">
                    {props.unavailable}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection title="Appearance">
                {props.language ? languageRow(props.language) : null}
                <FormRow
                    control={
                        props.appearanceThemes !== undefined &&
                        props.appearanceThemes.length > 0 ? (
                            <Select
                                aria-label="Theme"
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
                    label="Theme"
                />
                {props.appearanceDeviceOnly !== undefined &&
                props.onAppearanceDeviceOnlyChange !== undefined ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label="Only on this device"
                                checked={props.appearanceDeviceOnly}
                                id="happy-agent-settings-theme-device-only"
                                onChange={props.onAppearanceDeviceOnlyChange}
                                size="small"
                            />
                        }
                        description="Your other devices keep their own theme"
                        htmlFor="happy-agent-settings-theme-device-only"
                        label="Only on this device"
                    />
                ) : null}
                {props.statusBar
                    ? statusBarRow(
                          "theme",
                          "Theme switch in status bar",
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
                            segments={scrollbarSegments}
                            size="small"
                            value={props.scrollbarVisibility}
                        />
                    }
                    description="Automatic hides them two seconds after scrolling stops"
                    label="Scrollbars"
                />
                <FormRow
                    control={
                        <Switch
                            aria-label="Shimmer active titles"
                            checked={props.titleShimmerEnabled}
                            id="happy-agent-settings-title-shimmer"
                            onChange={props.onTitleShimmerChange}
                            size="small"
                        />
                    }
                    description="Animate running session, project, and workspace names"
                    htmlFor="happy-agent-settings-title-shimmer"
                    label="Shimmer active titles"
                />
                {props.onAvatarsAnimatedChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label="Animated avatars"
                                checked={props.avatarsAnimated === true}
                                id="happy-agent-settings-avatars-animated"
                                onChange={props.onAvatarsAnimatedChange}
                                size="small"
                            />
                        }
                        description="Avatars without a picture move. Uses more CPU, GPU, and battery."
                        htmlFor="happy-agent-settings-avatars-animated"
                        label="Animated avatars"
                    />
                ) : null}
                {props.onToolCallsGroupedChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label="Group tool calls"
                                checked={props.toolCallsGrouped === true}
                                id="happy-agent-settings-tool-calls-grouped"
                                onChange={props.onToolCallsGroupedChange}
                                size="small"
                            />
                        }
                        description="A run of tool calls is one line in the chat, and so is an answered question."
                        htmlFor="happy-agent-settings-tool-calls-grouped"
                        label="Group tool calls"
                    />
                ) : null}
                {props.onProjectsHiddenChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label="Hide projects"
                                checked={props.projectsHidden === true}
                                id="happy-agent-settings-projects-hidden"
                                onChange={props.onProjectsHiddenChange}
                                size="small"
                            />
                        }
                        description="Leave Projects out of the sidebar on every connection. Bots and tasks stay."
                        htmlFor="happy-agent-settings-projects-hidden"
                        label="Hide projects"
                    />
                ) : null}
                {props.onSubtasksHiddenChange ? (
                    <FormRow
                        control={
                            <Switch
                                aria-label="Hide subtasks"
                                checked={props.subtasksHidden === true}
                                id="happy-agent-settings-subtasks-hidden"
                                onChange={props.onSubtasksHiddenChange}
                                size="small"
                            />
                        }
                        description="Leave subtasks out of the sidebar, its folders and Recent. They stay in their task's list, in search and in links. Saved to your account."
                        htmlFor="happy-agent-settings-subtasks-hidden"
                        label="Hide subtasks"
                    />
                ) : null}
            </HappyAgentSettingsSection>
            {props.onSendReceiptsChange ? (
                <HappyAgentSettingsSection title="Privacy">
                    <FormRow
                        control={
                            <Switch
                                aria-label="Send read receipts"
                                checked={props.sendReceipts === true}
                                id="happy-agent-settings-send-receipts"
                                onChange={props.onSendReceiptsChange}
                                size="small"
                            />
                        }
                        description="Let others see when you have read their messages. Turned off, nobody sees what you read; you still see who read yours. Saved to your account."
                        htmlFor="happy-agent-settings-send-receipts"
                        label="Send read receipts"
                    />
                </HappyAgentSettingsSection>
            ) : null}
            {props.keepAwake && props.onKeepAwakeChange ? (
                <HappyAgentSettingsSection title="Keep awake">
                    <FormRow
                        control={
                            <Box width={280}>
                                <Select
                                    aria-label="Keep computer awake"
                                    fullWidth
                                    id="happy-agent-settings-keep-awake"
                                    onValueChange={(value) =>
                                        props.onKeepAwakeChange?.(value as SidebarKeepAwakeMode)
                                    }
                                    options={keepAwakeOptions}
                                    size="small"
                                    value={props.keepAwake}
                                />
                            </Box>
                        }
                        description="Only agents on this computer count. The display can still sleep."
                        htmlFor="happy-agent-settings-keep-awake"
                        label="Keep computer awake"
                    />
                    {props.statusBar
                        ? statusBarRow(
                              "keep-awake",
                              "Keep-awake switch in status bar",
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
                <HappyAgentSettingsSection title="Notifications">
                    {props.completionSound && props.onCompletionSoundChange ? (
                        <FormRow
                            control={
                                <SegmentedControl
                                    aria-label="Completion sound"
                                    onChange={(value) =>
                                        props.onCompletionSoundChange?.(
                                            value as HappyAgentCompletionSound,
                                        )
                                    }
                                    segments={completionSoundSegments}
                                    size="small"
                                    value={props.completionSound}
                                />
                            }
                            description="Plays when a conversation finishes. Saved per connection."
                            label="Completion sound"
                        />
                    ) : null}
                    {props.messageSound && props.onMessageSoundChange ? (
                        <FormRow
                            control={
                                <SegmentedControl
                                    aria-label="Message sound"
                                    onChange={(value) =>
                                        props.onMessageSoundChange?.(
                                            value as HappyAgentMessageSound,
                                        )
                                    }
                                    segments={messageSoundSegments}
                                    size="small"
                                    value={props.messageSound}
                                />
                            }
                            description="Plays when someone writes in a channel or direct message that notifies you. Never for the conversation you are reading. Saved per connection."
                            label="Message sound"
                        />
                    ) : null}
                    {props.onDockBadgeShownChange ? (
                        <FormRow
                            control={
                                <Switch
                                    aria-label="Unread badge"
                                    checked={props.dockBadgeShown === true}
                                    id="happy-agent-settings-dock-badge"
                                    onChange={props.onDockBadgeShownChange}
                                    size="small"
                                />
                            }
                            description="Count your bots and joined tasks with unread replies on the app icon. Subtasks count only while their dots are on."
                            htmlFor="happy-agent-settings-dock-badge"
                            label="Unread badge"
                        />
                    ) : null}
                    {props.onSubtaskUnreadShownChange ? (
                        <FormRow
                            control={
                                <Switch
                                    aria-label="Unread dots on subtasks"
                                    checked={props.subtaskUnreadShown === true}
                                    id="happy-agent-settings-subtask-unread"
                                    onChange={props.onSubtaskUnreadShownChange}
                                    size="small"
                                />
                            }
                            description="Mark subtasks with unread replies in the sidebar and count them toward the badge."
                            htmlFor="happy-agent-settings-subtask-unread"
                            label="Unread dots on subtasks"
                        />
                    ) : null}
                </HappyAgentSettingsSection>
            ) : null}
            <HappyAgentSettingsSection title="Links">
                <FormRow
                    control={
                        <SegmentedControl
                            aria-label="Open links in"
                            onChange={(value) =>
                                props.onLinkOpenPlacementChange(
                                    value as HappyAgentLinkOpenPlacementChoice,
                                )
                            }
                            segments={linkOpenSegments}
                            size="small"
                            value={props.linkOpenPlacement}
                        />
                    }
                    description="A link's own menu can always open it the other way"
                    label="Open links in"
                />
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection
                description="Saved to your account, so they follow you across devices."
                title="New sessions"
            >
                {props.onNewSessionStartChange ? (
                    <>
                        <FormRow
                            control={
                                <SegmentedControl
                                    aria-label="New sessions start on"
                                    data-testid="happy-agent-settings-new-session-start"
                                    disabled={props.unavailable !== undefined}
                                    onChange={(value) =>
                                        props.onNewSessionStartChange?.(
                                            value as HappyAgentNewSessionStart,
                                        )
                                    }
                                    segments={newSessionStartSegments}
                                    size="small"
                                    value={props.newSessionStart}
                                />
                            }
                            description={
                                props.newSessionStart === "lastStarted"
                                    ? "The model and effort of the last session you started"
                                    : "The model and effort chosen below"
                            }
                            label="New sessions start on"
                        />
                        <FormRow
                            control={
                                props.loading ? (
                                    <Box className="happy-agent-settings__pending">
                                        <Spinner size={16} />
                                        <span>Reading the model catalog…</span>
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
                                    ? "Follows the last session you started, on the account you last picked"
                                    : "Runs on the account you last picked in a chat"
                            }
                            label="Default model"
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
                    description="What a new session may do without asking"
                    label="Default access mode"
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
