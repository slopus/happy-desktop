import type {
    HappyAgentCompletionSound,
    HappyAgentMenusSnapshot,
    HappyAgentNewSessionStart,
    HappyAgentPermissionMode,
} from "happy-desktop-state";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { ComposerModelControl, type ComposerModelControlProps } from "../../ComposerModelControl";
import { FormRow } from "../../FormRow";
import { HappyAgentSessionControls } from "../../HappyAgentSessionControls";
import { SegmentedControl } from "../../SegmentedControl";
import { Select, type SelectOption } from "../../Select";
import { Spinner } from "../../Spinner";
import { SIDEBAR_THEME_OPTIONS } from "../../SidebarFooter";
import { SIDEBAR_KEEP_AWAKE_OPTIONS, type SidebarKeepAwakeMode } from "../../SidebarKeepAwakeMenu";
import { Switch } from "../../Switch";
import { HappyAgentProductAnalyticsSettings } from "./HappyAgentProductAnalyticsSettings";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export type HappyAgentAppearanceChoice = "system" | "light" | "dark" | "midnight" | "custom";
export type HappyAgentScrollbarVisibilityChoice = "always" | "automatic";
/** Where a clicked web link opens: the side panel's browser tab, or the machine's browser. */
export type HappyAgentLinkOpenPlacementChoice = "panel" | "browser";

export type HappyAgentGeneralSettingsProps = {
    appearance: HappyAgentAppearanceChoice;
    appearanceModes?: readonly HappyAgentAppearanceChoice[];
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
    /** Absent where the host does not manage updates. */
    previewUpdatesEnabled?: boolean;
    onPreviewUpdatesChange?: (enabled: boolean) => void;
    /** Application updates download automatically; only a completed download can be applied. */
    desktopUpdate?: {
        action: "refresh" | "restart";
        detail?: string;
        status: "available" | "downloading" | "downloaded";
        version?: string;
    };
    onDesktopUpdateApply?: () => void;
    /** The managed Happy Agent installation, absent outside the native desktop shell. */
    agent?: {
        availableVersion?: string;
        error?: string;
        installedVersion?: string;
        managed: boolean;
        message?: string;
        operation: "idle" | "checking" | "downloading" | "upgrading";
        runningVersion?: string;
        runtime: "stopped" | "starting" | "ready";
        updateAvailable: boolean;
        /**
         * A newer version already downloaded and waiting on the person. Its
         * presence turns the offer from "fetch this" into "stop the agent and
         * run it", which is the only half of an update anyone has to decide.
         */
        readyVersion?: string;
        /** Every version that can be run, newest first; empty before the first check. */
        versions: readonly {
            downloaded: boolean;
            prerelease: boolean;
            version: string;
        }[];
    };
    onAppearanceChange: (appearance: HappyAgentAppearanceChoice) => void;
    onScrollbarVisibilityChange: (visibility: HappyAgentScrollbarVisibilityChoice) => void;
    onLinkOpenPlacementChange: (placement: HappyAgentLinkOpenPlacementChoice) => void;
    onTitleShimmerChange: (enabled: boolean) => void;
    onPermissionModeChange: (mode: HappyAgentPermissionMode) => void;
    onAgentCheck?: () => void;
    onAgentUpgrade?: () => void;
    onAgentVersionSelect?: (version: string) => void;
    /** Drains and restarts the agent on the version it is already running. */
    onAgentRestart?: () => void;
};

const appearanceSegments = SIDEBAR_THEME_OPTIONS.map(({ mode, label }) => ({ value: mode, label }));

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

const newSessionStartSegments = [
    { value: "lastStarted", label: "Last session" },
    { value: "default", label: "Default model" },
];

const linkOpenSegments = [
    { value: "panel", label: "Side panel" },
    { value: "browser", label: "Browser" },
];

/**
 * The General category: how the window looks, and what a new session on this
 * machine starts with. The model list is the daemon's catalog, so the picker
 * names one model rather than a per-provider matrix of defaults — the providers
 * already decide which models exist.
 */
export function HappyAgentGeneralSettings(props: HappyAgentGeneralSettingsProps) {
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
                <FormRow
                    control={
                        <SegmentedControl
                            onChange={(value) =>
                                props.onAppearanceChange(value as HappyAgentAppearanceChoice)
                            }
                            segments={appearanceSegments.filter(
                                (option) => props.appearanceModes?.includes(option.value) ?? true,
                            )}
                            size="small"
                            value={props.appearance}
                        />
                    }
                    label="Theme"
                />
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
            </HappyAgentSettingsSection>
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
            {props.agent || props.onPreviewUpdatesChange || props.desktopUpdate ? (
                <HappyAgentSettingsSection title="Happy Agent">
                    {props.agent ? (
                        <FormRow
                            control={
                                <Box className="happy-agent-settings__agent-control">
                                    {/* Downloading says so right here and nowhere else.
                                        It interrupts nobody, so it gets a line in the
                                        row it belongs to rather than the window. */}
                                    {props.agent.managed &&
                                    (props.agent.operation === "checking" ||
                                        props.agent.operation === "downloading") ? (
                                        <Box className="happy-agent-settings__pending">
                                            <Spinner size={16} />
                                            <span>
                                                {props.agent.operation === "checking"
                                                    ? "Checking…"
                                                    : "Downloading…"}
                                            </span>
                                        </Box>
                                    ) : null}
                                    {props.agent.managed && props.onAgentVersionSelect ? (
                                        <Box width={220}>
                                            <Select
                                                aria-label="Happy Agent version"
                                                disabled={
                                                    props.agent.operation !== "idle" ||
                                                    props.agent.versions.length === 0
                                                }
                                                fullWidth
                                                id="happy-agent-settings-agent-version"
                                                onValueChange={props.onAgentVersionSelect}
                                                options={agentVersionOptions(
                                                    props.agent.versions,
                                                    props.agent.availableVersion,
                                                )}
                                                placeholder={
                                                    props.agent.versions.length === 0
                                                        ? "No versions read yet"
                                                        : "Choose a version"
                                                }
                                                size="small"
                                                value={props.agent.installedVersion}
                                            />
                                        </Box>
                                    ) : (
                                        <span className="happy-agent-settings__agent-version">
                                            {!props.agent.managed
                                                ? "External"
                                                : props.agent.installedVersion
                                                  ? `v${props.agent.installedVersion}`
                                                  : "Not installed"}
                                        </span>
                                    )}
                                    {props.agent.managed &&
                                    props.agent.updateAvailable &&
                                    props.onAgentUpgrade ? (
                                        <Button
                                            loading={props.agent.operation === "upgrading"}
                                            onClick={props.onAgentUpgrade}
                                            size="small"
                                            variant="secondary"
                                        >
                                            {/* "Install" once the bytes are already here,
                                                which is the ordinary case: the fetch
                                                happened on its own, and what is left to
                                                agree to is the interruption. */}
                                            {props.agent.readyVersion
                                                ? `Install v${props.agent.readyVersion}`
                                                : props.agent.availableVersion
                                                  ? `Update to ${props.agent.availableVersion}`
                                                  : "Update"}
                                        </Button>
                                    ) : null}
                                    {props.agent.managed && props.onAgentCheck ? (
                                        <Button
                                            disabled={props.agent.operation !== "idle"}
                                            onClick={props.onAgentCheck}
                                            size="small"
                                            variant="ghost"
                                        >
                                            Check for updates
                                        </Button>
                                    ) : null}
                                    {props.agent.managed && props.onAgentRestart ? (
                                        <Button
                                            disabled={props.agent.operation !== "idle"}
                                            onClick={props.onAgentRestart}
                                            size="small"
                                            variant="secondary"
                                        >
                                            Restart
                                        </Button>
                                    ) : null}
                                </Box>
                            }
                            description={`${agentRuntimeLabel(
                                props.agent.runtime,
                                props.agent.runningVersion,
                            )}. ${agentDescription(props.agent)} Switching or restarting lets running work finish first.`}
                            label="Version"
                            layout="stacked"
                        />
                    ) : null}
                    {props.desktopUpdate ? (
                        <FormRow
                            control={
                                <Box className="happy-agent-settings__agent-control">
                                    <span aria-live="polite" role="status">
                                        {props.desktopUpdate.status === "downloaded"
                                            ? `Ready to ${props.desktopUpdate.action}`
                                            : props.desktopUpdate.status === "downloading"
                                              ? `Downloading${props.desktopUpdate.detail ? ` · ${props.desktopUpdate.detail}` : "…"}`
                                              : "Ready to download"}
                                    </span>
                                    {props.desktopUpdate.status === "downloaded" &&
                                    props.onDesktopUpdateApply ? (
                                        <Button
                                            onClick={props.onDesktopUpdateApply}
                                            size="small"
                                            variant="secondary"
                                        >
                                            {props.desktopUpdate.action === "refresh"
                                                ? "Refresh"
                                                : "Restart"}
                                        </Button>
                                    ) : null}
                                </Box>
                            }
                            description={
                                props.desktopUpdate.version
                                    ? `Version ${props.desktopUpdate.version} · Updates download automatically.`
                                    : "Updates download automatically."
                            }
                            label="Desktop update"
                        />
                    ) : null}
                    {props.onPreviewUpdatesChange ? (
                        <FormRow
                            control={
                                <Switch
                                    aria-label="Preview updates"
                                    checked={props.previewUpdatesEnabled === true}
                                    id="happy-agent-settings-preview-updates"
                                    onChange={props.onPreviewUpdatesChange}
                                    size="small"
                                />
                            }
                            description="Offer preview Desktop and Happy Agent releases. Turning this off never downgrades."
                            htmlFor="happy-agent-settings-preview-updates"
                            label="Preview updates"
                        />
                    ) : null}
                </HappyAgentSettingsSection>
            ) : null}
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

/**
 * The picker's rows. Each says what choosing it would cost — a version already
 * on this machine starts immediately, anything else is a download — and which
 * one the automatic check considers current.
 */
function agentVersionOptions(
    versions: NonNullable<HappyAgentGeneralSettingsProps["agent"]>["versions"],
    latestVersion: string | undefined,
): SelectOption[] {
    return versions.map((entry) => {
        const notes = [
            entry.version === latestVersion ? "Latest" : undefined,
            entry.prerelease ? "Pre-release" : undefined,
            entry.downloaded ? "Downloaded" : undefined,
        ].filter((note) => note !== undefined);
        return {
            label:
                notes.length > 0 ? `v${entry.version} · ${notes.join(" · ")}` : `v${entry.version}`,
            value: entry.version,
        };
    });
}

function agentDescription(agent: NonNullable<HappyAgentGeneralSettingsProps["agent"]>): string {
    if (!agent.managed) return "This daemon is supplied by an external development environment.";
    if (agent.error)
        return `Happy Agent reported: ${agent.error} Update checks continue automatically.`;
    return (
        agent.message ??
        (agent.updateAvailable ? "A newer verified release is ready." : "Up to date.")
    );
}

function agentRuntimeLabel(
    runtime: NonNullable<HappyAgentGeneralSettingsProps["agent"]>["runtime"],
    runningVersion: string | undefined,
): string {
    switch (runtime) {
        case "ready":
            return runningVersion ? `Running · v${runningVersion}` : "Running";
        case "starting":
            return "Starting";
        case "stopped":
            return "Stopped";
    }
}
