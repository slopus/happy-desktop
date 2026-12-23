import { t } from "happy-desktop-i18n";
import type { BadgeVariant } from "../../Badge";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { Switch } from "../../Switch";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

export type HappyAgentComputerUseState = "off" | "permissions" | "starting" | "running" | "failed";

export interface HappyAgentComputerUseSettingsProps {
    readonly enabled: boolean;
    readonly state: HappyAgentComputerUseState;
    /** Why it stopped, or why the last change was not saved. */
    readonly error?: string;
    /** What macOS allows; absent on systems without these permissions. */
    readonly permissions?: {
        readonly accessibility: boolean;
        readonly screenRecording: boolean;
    };
    onEnabledChange(enabled: boolean): void;
    onPermissionRequest(permission: "accessibility" | "screenRecording"): void;
}

const CONTROL_ID = "happy-agent-settings-computer-use";

/**
 * C-422 HappyAgentComputerUseSettings — Settings › Computer use: the switch
 * for the driver that sees and controls apps on this computer, how it is
 * doing, and on macOS the two permissions it needs.
 */
export function HappyAgentComputerUseSettings(props: HappyAgentComputerUseSettingsProps) {
    const words = t().settingsGeneral.computerUse;
    const status: Record<HappyAgentComputerUseState, [label: string, variant: BadgeVariant]> = {
        off: [words.off, "neutral"],
        permissions: [words.needsPermission, "warning"],
        starting: [words.starting, "neutral"],
        running: [words.ready, "success"],
        failed: [words.stopped, "danger"],
    };
    const [label, variant] = status[props.state];
    const permission = (
        kind: "accessibility" | "screenRecording",
        ionicon: "hand-left-outline" | "eye-outline",
        name: string,
        description: string,
        allowed: boolean,
    ) => (
        <FormRow
            control={
                allowed ? (
                    <HappyAgentSettingsStatus label={words.allowed} variant="success" />
                ) : (
                    <Button
                        aria-label={words.allowNamed({ name })}
                        onClick={() => props.onPermissionRequest(kind)}
                        size="small"
                        variant="secondary"
                    >
                        {words.allow}
                    </Button>
                )
            }
            description={description}
            icon={<IconTile ionicon={ionicon} tone="purple" />}
            label={name}
        />
    );
    return (
        <HappyAgentSettingsSection description={words.description} rows="cards">
            <HappyAgentSettingsGroup>
                <FormRow
                    control={
                        <Switch
                            aria-label={words.enable}
                            checked={props.enabled}
                            id={CONTROL_ID}
                            onChange={props.onEnabledChange}
                            size="small"
                        />
                    }
                    description={words.enableDescription}
                    htmlFor={CONTROL_ID}
                    icon={<IconTile ionicon="desktop-outline" tone="blue" />}
                    label={words.enable}
                />
                <FormRow
                    control={<HappyAgentSettingsStatus label={label} variant={variant} />}
                    icon={<IconTile ionicon="pulse-outline" tone="gray" />}
                    label={words.status}
                />
            </HappyAgentSettingsGroup>
            {props.permissions ? (
                <HappyAgentSettingsGroup>
                    {permission(
                        "accessibility",
                        "hand-left-outline",
                        words.accessibility,
                        words.accessibilityDescription,
                        props.permissions.accessibility,
                    )}
                    {permission(
                        "screenRecording",
                        "eye-outline",
                        words.screenRecording,
                        words.screenRecordingDescription,
                        props.permissions.screenRecording,
                    )}
                </HappyAgentSettingsGroup>
            ) : null}
            {props.error ? (
                <Banner tone="danger" title={words.problem}>
                    {props.error}
                </Banner>
            ) : null}
        </HappyAgentSettingsSection>
    );
}
