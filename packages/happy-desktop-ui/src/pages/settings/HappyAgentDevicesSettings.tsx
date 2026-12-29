import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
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
    /** Signs a phone in from here, saying to which server. Absent where this window cannot. */
    readonly phoneConnect?: { readonly detail: string; onConnect(): void };
}

const KIND_ICONS: Readonly<Record<HappyAgentDeviceKind, IoniconName>> = {
    phone: "phone-portrait-outline",
    tablet: "tablet-portrait-outline",
    desktop: "laptop-outline",
    web: "globe-outline",
};

/** Settings › Devices on Happy Cloud: connecting a phone, over the devices signed in to the account. */
export function HappyAgentDevicesSettings(props: HappyAgentDevicesSettingsProps) {
    const { phoneConnect } = props;
    const words = t().settingsGeneral.mobile;
    return (
        <>
            {phoneConnect ? (
                <HappyAgentSettingsSection rows="cards">
                    <HappyAgentSettingsGroup>
                        <FormRow
                            control={
                                <Button
                                    data-testid="happy-agent-devices-phone-connect"
                                    onClick={phoneConnect.onConnect}
                                    size="small"
                                    variant="secondary"
                                >
                                    {words.showQr}
                                </Button>
                            }
                            description={phoneConnect.detail}
                            icon={<IconTile ionicon="phone-portrait-outline" tone="green" />}
                            label={words.connect}
                            setting="connect-phone"
                        />
                    </HappyAgentSettingsGroup>
                </HappyAgentSettingsSection>
            ) : null}
            <DeviceList {...props} />
        </>
    );
}

function DeviceList(props: HappyAgentDevicesSettingsProps) {
    const words = t().settingsGeneral.devices;
    const error = props.error ? (
        <Banner tone="danger" title={words.unavailable}>
            {props.error}
        </Banner>
    ) : null;
    if (props.loading)
        return (
            <Box className="happy-agent-settings__pending">
                <Spinner size={16} />
                <span>{words.reading}</span>
            </Box>
        );
    if (props.devices.length === 0)
        return (
            error ?? (
                <Box className="happy-agent-devices__empty">
                    <EmptyState
                        description={words.introduction}
                        icon="laptop"
                        title={words.empty}
                    />
                </Box>
            )
        );
    return (
        <HappyAgentSettingsSection description={words.introduction} rows="cards">
            {error}
            <HappyAgentSettingsGroup>
                {props.devices.map((device) => (
                    <FormRow
                        control={
                            device.current ? (
                                <HappyAgentSettingsStatus
                                    label={words.thisDevice}
                                    variant="success"
                                />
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
