import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { SegmentedControl } from "../../SegmentedControl";
import type { HappyAgentSettingId } from "../../happyAgentSettingIds";
import { useHappyAgentSettingElement } from "../../happyAgentSettingLink";
import { Select, type SelectOption } from "../../Select";
import { Spinner } from "../../Spinner";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Where one part of the app stands with its own updates. */
export type HappyAgentVersionStatus =
    | { readonly type: "current" }
    | { readonly type: "checking" }
    | { readonly type: "downloading"; readonly version?: string; readonly fraction?: number }
    | { readonly type: "ready"; readonly version: string }
    | { readonly type: "failed"; readonly message: string }
    /** This copy cannot update itself, and `message` says so whole. */
    | { readonly type: "unsupported"; readonly message: string };

/** A part of this app that every server it opens shares: the renderer or the native app. */
export interface HappyAgentVersionsComponent {
    readonly version?: string;
    readonly status: HappyAgentVersionStatus;
}

/** The managed Happy Agent installation, absent outside the native desktop shell. */
export interface HappyAgentVersionsAgent {
    readonly availableVersion?: string;
    readonly error?: string;
    readonly installedVersion?: string;
    readonly managed: boolean;
    readonly message?: string;
    readonly operation: "idle" | "checking" | "downloading" | "upgrading";
    readonly runningVersion?: string;
    readonly runtime: "stopped" | "starting" | "ready";
    readonly updateAvailable: boolean;
    /**
     * A newer version already downloaded and waiting on the person. Its
     * presence turns the offer from "fetch this" into "stop the agent and
     * run it", which is the only half of an update anyone has to decide.
     */
    readonly readyVersion?: string;
    /** Every version that can be run, newest first; empty before the first check. */
    readonly versions: readonly {
        readonly downloaded: boolean;
        readonly prerelease: boolean;
        readonly version: string;
    }[];
}

export interface HappyAgentVersionsSettingsProps {
    /** Absent where the host does not manage updates, which offers no channel. */
    previewUpdatesEnabled?: boolean;
    onPreviewUpdatesChange?: (enabled: boolean) => void;
    /** Asks every part listed below for its latest release at once. */
    onUpdatesCheck?: () => void;
    renderer?: HappyAgentVersionsComponent;
    onRendererReload?: () => void;
    native?: HappyAgentVersionsComponent;
    onNativeRestart?: () => void;
    /** The server the next group belongs to, as the person knows it. */
    serverLabel: string;
    agent?: HappyAgentVersionsAgent;
    /** The agent runs on this computer, not on the open server; it gets its own heading. */
    agentElsewhere?: boolean;
    onAgentCheck?: () => void;
    onAgentUpgrade?: () => void;
    /** Installs that exact version when it is not here yet, then runs the agent on it. */
    onAgentVersionSelect?: (version: string) => void;
    /** Drains and restarts the agent on the version it is already running. */
    onAgentRestart?: () => void;
    /** A Happy Cloud server's own version; the server updates itself. */
    cluster?: { readonly version?: string };
}

type Tone = "current" | "busy" | "ready" | "failed" | "quiet";

/**
 * One status line. Every row draws the same slots — mark, sentence, progress,
 * action — in every state, so a row never changes height or moves its
 * neighbours as its update goes from checking to ready.
 */
interface VersionLine {
    readonly tone: Tone;
    readonly text: string;
    /** 0 to 1, or `null` for a download whose size is not reported. */
    readonly progress?: number | null;
    readonly action?: {
        readonly label: string;
        readonly onClick: () => void;
        readonly variant: "primary" | "secondary" | "ghost";
        readonly disabled?: boolean;
    };
}

function channelSegments() {
    const words = t().settingsGeneral.versions;
    return [
        { value: "stable", label: words.stable },
        { value: "preview", label: words.preview },
    ];
}

/**
 * Versions and updates, in one shape for everything: the parts of this app
 * every server shares, then what the open server runs. The release channel is
 * chosen once, above them all.
 */
export function HappyAgentVersionsSettings(props: HappyAgentVersionsSettingsProps) {
    const onPreviewUpdatesChange = props.onPreviewUpdatesChange;
    const appShown = props.renderer !== undefined || props.native !== undefined;
    // The agent on this computer is the open server's own only when that
    // server is this computer; otherwise it has a heading of its own.
    const serverAgent = props.agent !== undefined && props.agentElsewhere !== true;
    const computerAgent = props.agent !== undefined && props.agentElsewhere === true;
    const serverShown = serverAgent || props.cluster !== undefined;
    const agent = props.agent;
    const words = t().settingsGeneral.versions;
    const channelElement = useHappyAgentSettingElement("release-channel", [
        words.title,
        words.channel,
        words.channelDescription,
        words.checkForUpdates,
    ]);
    const agentRow = agent ? (
        <VersionRow
            line={agentLine(props)}
            name="Happy Agent"
            picker={
                agent.managed && props.onAgentVersionSelect ? (
                    <Select
                        aria-label={words.agentVersion}
                        disabled={agent.operation !== "idle" || agent.versions.length === 0}
                        id="happy-agent-settings-agent-version"
                        onValueChange={props.onAgentVersionSelect}
                        options={agentVersionOptions(agent.versions, agent.availableVersion)}
                        placeholder={
                            agent.installedVersion
                                ? `v${agent.installedVersion}`
                                : words.notInstalled
                        }
                        size="small"
                        value={agent.installedVersion}
                        width={280}
                    />
                ) : undefined
            }
            scope={words.thisComputer}
            setting="happy-agent-version"
            version={
                agent.managed ? agent.installedVersion : (agent.runningVersion ?? words.external)
            }
        />
    ) : null;
    return (
        <HappyAgentSettingsSection title={words.title}>
            {onPreviewUpdatesChange || props.onUpdatesCheck ? (
                <Box className="happy-agent-versions__channel" {...channelElement}>
                    <Box className="happy-agent-versions__channel-text">
                        {onPreviewUpdatesChange ? (
                            <>
                                <span className="happy-agent-versions__channel-label">
                                    {words.channel}
                                </span>
                                <span className="happy-agent-versions__channel-description">
                                    {words.channelDescription}
                                </span>
                            </>
                        ) : null}
                    </Box>
                    <Box className="happy-agent-versions__channel-controls">
                        {onPreviewUpdatesChange ? (
                            <SegmentedControl
                                onChange={(value) => onPreviewUpdatesChange(value === "preview")}
                                segments={channelSegments()}
                                size="small"
                                value={props.previewUpdatesEnabled === true ? "preview" : "stable"}
                            />
                        ) : null}
                        {props.onUpdatesCheck ? (
                            <Button
                                disabled={updatesChecking(props)}
                                onClick={props.onUpdatesCheck}
                                size="small"
                                variant="ghost"
                            >
                                {words.checkForUpdates}
                            </Button>
                        ) : null}
                    </Box>
                </Box>
            ) : null}
            {appShown ? (
                <Box className="happy-agent-versions__group-label">{words.thisApp}</Box>
            ) : null}
            {props.renderer ? (
                <VersionRow
                    line={componentLine(
                        props.renderer.status,
                        words.reload,
                        props.onRendererReload,
                    )}
                    name={words.renderer}
                    scope={words.allServers}
                    setting="renderer-version"
                    version={props.renderer.version}
                />
            ) : null}
            {props.native ? (
                <VersionRow
                    line={componentLine(
                        props.native.status,
                        words.restartApp,
                        props.onNativeRestart,
                    )}
                    name={words.nativeApp}
                    scope={words.allServers}
                    setting="native-app-version"
                    version={props.native.version}
                />
            ) : null}
            {serverShown ? (
                <Box className="happy-agent-versions__group-label">
                    {words.thisServer({ server: props.serverLabel })}
                </Box>
            ) : null}
            {serverAgent ? agentRow : null}
            {props.cluster ? (
                <VersionRow
                    line={{
                        tone: "current",
                        text: words.managedByServer,
                    }}
                    name={words.cluster}
                    scope={words.thisServerScope}
                    setting="cluster-version"
                    version={props.cluster.version}
                />
            ) : null}
            {computerAgent ? (
                <Box className="happy-agent-versions__group-label">{words.thisComputer}</Box>
            ) : null}
            {computerAgent ? agentRow : null}
        </HappyAgentSettingsSection>
    );
}

/** A check is already under way somewhere; asking again would only queue behind it. */
function updatesChecking(props: HappyAgentVersionsSettingsProps): boolean {
    return (
        props.renderer?.status.type === "checking" ||
        props.native?.status.type === "checking" ||
        (props.agent !== undefined && props.agent.operation !== "idle")
    );
}

function VersionRow(props: {
    line: VersionLine;
    name: string;
    picker?: ReactNode;
    scope: string;
    setting: HappyAgentSettingId;
    version: string | undefined;
}) {
    const { line } = props;
    const settingElement = useHappyAgentSettingElement(props.setting, [props.name]);
    return (
        <Box
            className="happy-agent-versions__row"
            data-happy-desktop-ui="happy-agent-versions-row"
            {...settingElement}
        >
            <Box className="happy-agent-versions__head">
                <span className="happy-agent-versions__name">{props.name}</span>
                <span className="happy-agent-versions__tag">{props.scope}</span>
                <span className="happy-agent-versions__spacer" />
                {props.picker ?? (
                    <span className="happy-agent-versions__version">
                        {props.version
                            ? /^\d/u.test(props.version)
                                ? `v${props.version}`
                                : props.version
                            : "—"}
                    </span>
                )}
            </Box>
            <Box className="happy-agent-versions__status" data-tone={line.tone}>
                <span className="happy-agent-versions__mark">
                    {line.tone === "busy" ? (
                        <Spinner size={14} tone="muted" />
                    ) : (
                        <span className="happy-agent-versions__dot" />
                    )}
                </span>
                <span
                    aria-live="polite"
                    className="happy-agent-versions__text"
                    role="status"
                    title={line.text}
                >
                    {line.text}
                </span>
                <span className="happy-agent-versions__progress">
                    {line.progress === undefined ? null : (
                        <span
                            className="happy-agent-versions__bar"
                            data-indeterminate={line.progress === null ? "" : undefined}
                        >
                            <span
                                className="happy-agent-versions__bar-fill"
                                style={
                                    line.progress === null
                                        ? undefined
                                        : { width: `${Math.round(line.progress * 100)}%` }
                                }
                            />
                        </span>
                    )}
                </span>
                <span className="happy-agent-versions__action">
                    {line.action ? (
                        <Button
                            disabled={line.action.disabled}
                            onClick={line.action.onClick}
                            size="small"
                            variant={line.action.variant}
                        >
                            {line.action.label}
                        </Button>
                    ) : null}
                </span>
            </Box>
        </Box>
    );
}

function componentLine(
    status: HappyAgentVersionStatus,
    actionLabel: string,
    onAction: (() => void) | undefined,
): VersionLine {
    const words = t().settingsGeneral.versions;
    switch (status.type) {
        case "current":
            return { tone: "current", text: words.upToDate };
        case "checking":
            return { tone: "busy", text: words.checking };
        case "downloading":
            return {
                tone: "busy",
                text: status.version
                    ? words.downloadingVersion({ version: status.version })
                    : words.downloading,
                progress: status.fraction ?? null,
            };
        case "ready":
            return {
                tone: "ready",
                text: words.ready({ version: status.version }),
                ...(onAction
                    ? { action: { label: actionLabel, onClick: onAction, variant: "primary" } }
                    : {}),
            };
        case "failed":
            return { tone: "failed", text: words.failed({ message: status.message }) };
        case "unsupported":
            return { tone: "quiet", text: status.message };
    }
}

function agentLine(props: HappyAgentVersionsSettingsProps): VersionLine {
    const agent = props.agent!;
    const words = t().settingsGeneral.versions;
    const restart =
        props.onAgentRestart && agent.runtime === "ready"
            ? {
                  label: words.restart,
                  onClick: props.onAgentRestart,
                  variant: "ghost" as const,
                  disabled: agent.operation !== "idle",
              }
            : undefined;
    if (!agent.managed) return { tone: "quiet", text: words.development };
    if (agent.operation === "upgrading") return { tone: "busy", text: words.restarting };
    if (agent.operation === "checking") return { tone: "busy", text: words.checking };
    if (agent.operation === "downloading")
        return {
            tone: "busy",
            text: agent.availableVersion
                ? words.downloadingVersion({ version: agent.availableVersion })
                : words.downloading,
            progress: null,
        };
    if (agent.error)
        return {
            tone: "failed",
            text: agent.error,
            ...(props.onAgentCheck
                ? {
                      action: {
                          label: t().common.action.tryAgain,
                          onClick: props.onAgentCheck,
                          variant: "secondary",
                      },
                  }
                : {}),
        };
    if (agent.readyVersion && agent.updateAvailable && props.onAgentUpgrade)
        return {
            tone: "ready",
            text: words.readyInstall({ version: agent.readyVersion }),
            action: { label: words.install, onClick: props.onAgentUpgrade, variant: "primary" },
        };
    if (agent.runtime === "starting") return { tone: "busy", text: words.starting };
    if (agent.runtime === "stopped")
        return {
            tone: "failed",
            text: agent.installedVersion ? words.notRunning : words.notInstalledYet,
        };
    return {
        tone: "current",
        text:
            agent.runningVersion && agent.runningVersion !== agent.installedVersion
                ? words.runningVersion({ version: agent.runningVersion })
                : agent.updateAvailable && agent.availableVersion
                  ? words.available({ version: agent.availableVersion })
                  : words.runningUpToDate,
        ...(restart ? { action: restart } : {}),
    };
}

/**
 * The picker's rows. Each says what choosing it would cost — a version already
 * on this machine starts immediately, anything else is a download — and which
 * one the automatic check considers current.
 */
function agentVersionOptions(
    versions: HappyAgentVersionsAgent["versions"],
    latestVersion: string | undefined,
): SelectOption[] {
    const words = t().settingsGeneral.versions;
    return versions.map((entry) => {
        const notes = [
            entry.version === latestVersion ? words.latest : undefined,
            entry.prerelease ? words.prerelease : undefined,
            entry.downloaded ? words.downloaded : undefined,
        ].filter((note) => note !== undefined);
        return {
            label:
                notes.length > 0 ? `v${entry.version} · ${notes.join(" · ")}` : `v${entry.version}`,
            value: entry.version,
        };
    });
}
