import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { EmptyState } from "../../EmptyState";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { Spinner } from "../../Spinner";
import type { IoniconName } from "../../vectorIcons/VectorIcon";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

export type HappyAgentDeviceKind = "phone" | "tablet" | "desktop" | "web";

/** One device signed in to the account, as Settings › Devices lists it. */
export interface HappyAgentDeviceRow {
    readonly id: string;
    readonly name: string;
    /** Absent for an old sign-in that never described its device. */
    readonly kind?: HappyAgentDeviceKind;
    /** What it is and runs, and where it is signed in, in one line. */
    readonly detail?: string;
    /** When it last used the account, already in words: "Active now", "2 h ago". */
    readonly lastUsed: string;
    /** It is the device this window runs on. */
    readonly current: boolean;
}

export interface HappyAgentDevicesSettingsProps {
    readonly devices: readonly HappyAgentDeviceRow[];
    readonly loading: boolean;
    /** Why the list could not be read; a list already read stays under it. */
    readonly error?: string;
}

const INTRODUCTION =
    "Every device signed in to your Happy account, and when each last used it, to within 15 minutes.";

const KIND_ICONS: Readonly<Record<HappyAgentDeviceKind, IoniconName>> = {
    phone: "phone-portrait-outline",
    tablet: "tablet-portrait-outline",
    desktop: "laptop-outline",
    web: "globe-outline",
};

/** Settings › Devices on Happy Cloud: the devices signed in to the account. Read-only. */
export function HappyAgentDevicesSettings(props: HappyAgentDevicesSettingsProps) {
    const error = props.error ? (
        <Banner tone="danger" title="Devices unavailable">
            {props.error}
        </Banner>
    ) : null;
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>Reading your devices…</span>
            </Box>
        );
    if (props.devices.length === 0)
        return (
            error ?? (
                <Box className="happy-agent-devices__empty">
                    <EmptyState description={INTRODUCTION} icon="laptop" title="No devices" />
                </Box>
            )
        );
    return (
        <HappyAgentSettingsSection description={INTRODUCTION} rows="cards">
            {error}
            <HappyAgentSettingsGroup>
                {props.devices.map((device) => (
                    <FormRow
                        control={
                            device.current ? (
                                <HappyAgentSettingsStatus label="This device" variant="success" />
                            ) : (
                                <span className="happy-agent-devices__last-used">
                                    {device.lastUsed}
                                </span>
                            )
                        }
                        data-testid="happy-agent-device-row"
                        {...(device.detail ? { description: device.detail } : {})}
                        icon={
                            <IconTile
                                ionicon={device.kind ? KIND_ICONS[device.kind] : "key-outline"}
                                tone={device.current ? "green" : "gray"}
                            />
                        }
                        key={device.id}
                        label={device.name}
                    />
                ))}
            </HappyAgentSettingsGroup>
        </HappyAgentSettingsSection>
    );
}
