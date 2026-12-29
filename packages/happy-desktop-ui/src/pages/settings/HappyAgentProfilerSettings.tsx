import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { CopyButton } from "../../CopyButton";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

export type HappyAgentProfilerStatus =
    | "stopped"
    | "starting"
    | "running"
    | "stopping"
    | "partial"
    | "error"
    | "unavailable";

export interface HappyAgentProfilerCapabilities {
    readonly liveDebuggerAttach: boolean;
    readonly nativeTrace: boolean;
    readonly processMetrics: boolean;
    readonly reactAttribution: boolean;
    readonly reactDevtoolsProfiling: boolean;
    readonly rendererMetrics: boolean;
}

export interface HappyAgentProfilerSettingsProps {
    readonly artifactPath?: string;
    readonly capabilities: HappyAgentProfilerCapabilities;
    readonly error?: string;
    readonly onStart: () => void;
    readonly onStop: () => void;
    readonly partialReason?: string;
    readonly status: HappyAgentProfilerStatus;
    readonly supported: boolean;
}

/**
 * The profile control stays beside the live debugger controls in Dev Tools.
 * It describes the build capability explicitly: a normal renderer can still
 * capture native CDP timings, but cannot acquire React attribution after boot.
 */
export function HappyAgentProfilerSettings(props: HappyAgentProfilerSettingsProps) {
    const running = props.status === "running";
    const pending = props.status === "starting" || props.status === "stopping";
    const unavailable =
        !props.supported || (!props.capabilities.nativeTrace && props.status === "unavailable");
    const words = t().settingsGeneral.profiler;
    return (
        <>
            {props.error ? (
                <Banner tone="danger" title={words.unavailable}>
                    {props.error}
                </Banner>
            ) : null}
            {unavailable ? (
                <Banner tone="neutral" title={words.desktopOnly}>
                    {words.desktopOnlyDescription}
                </Banner>
            ) : null}
            <HappyAgentSettingsSection description={words.description} title={words.title}>
                <FormRow
                    control={
                        <Box style={{ alignItems: "center", display: "flex", gap: 8 }}>
                            <Button
                                disabled={unavailable || pending || running}
                                loading={props.status === "starting"}
                                onClick={props.onStart}
                                size="small"
                                variant="secondary"
                            >
                                {words.start}
                            </Button>
                            <Button
                                disabled={unavailable || pending || !running}
                                loading={props.status === "stopping"}
                                onClick={props.onStop}
                                size="small"
                                variant="secondary"
                            >
                                {words.stopAndSave}
                            </Button>
                        </Box>
                    }
                    description={statusDescription(props.status, props.partialReason)}
                    label={words.capture}
                    setting="performance-capture"
                />
                <FormRow
                    control={
                        <HappyAgentSettingsStatus
                            label={
                                props.capabilities.reactAttribution
                                    ? words.available
                                    : words.notAvailable
                            }
                            variant={props.capabilities.reactAttribution ? "success" : "neutral"}
                        />
                    }
                    description={words.reactAttributionDescription}
                    label={words.reactAttribution}
                    setting="react-attribution"
                />
                <FormRow
                    control={
                        <HappyAgentSettingsStatus
                            label={
                                props.capabilities.liveDebuggerAttach
                                    ? words.availableDuringCapture
                                    : words.notAvailable
                            }
                            variant={props.capabilities.liveDebuggerAttach ? "success" : "neutral"}
                        />
                    }
                    description={words.liveDebuggerDescription}
                    label={words.liveDebugger}
                    setting="live-debugger"
                />
                <FormRow
                    control={
                        <HappyAgentSettingsStatus
                            label={
                                props.capabilities.reactDevtoolsProfiling
                                    ? words.available
                                    : words.notAvailable
                            }
                            variant={
                                props.capabilities.reactDevtoolsProfiling ? "success" : "neutral"
                            }
                        />
                    }
                    description={words.devtoolsDescription}
                    label={words.devtools}
                    setting="react-devtools"
                />
                {props.artifactPath ? (
                    <FormRow
                        control={<CopyButton label={words.copyPath} text={props.artifactPath} />}
                        description={props.artifactPath}
                        label={words.lastArtifact}
                        setting="last-capture"
                    />
                ) : null}
            </HappyAgentSettingsSection>
        </>
    );
}

function statusDescription(status: HappyAgentProfilerStatus, partialReason?: string): string {
    const words = t().settingsGeneral.profiler;
    if (status === "starting") return words.starting;
    if (status === "running") return words.running;
    if (status === "stopping") return words.stopping;
    if (status === "partial")
        return partialReason ? words.partialWithReason({ reason: partialReason }) : words.partial;
    if (status === "error") return words.failed;
    return words.idle;
}
