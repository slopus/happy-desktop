import { t } from "happy-desktop-i18n";
import { useId } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { FormRow } from "../../FormRow";
import { Spinner } from "../../Spinner";
import { Switch } from "../../Switch";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentLocationSettingsProps {
    /** Whether teammates see the reader's location on their profile. */
    readonly profile: {
        readonly shown: boolean;
        /** Until the server says what it has. */
        readonly loading?: boolean;
        readonly saving?: boolean;
        /** Why the last change was refused. */
        readonly error?: string;
        onChange(shown: boolean): void;
    };
    /** Whether this device's own location is shared; absent where the device cannot read it. */
    readonly device?: {
        readonly sharing: boolean;
        /** Waiting on the system's question or the first reading. */
        readonly starting?: boolean;
        readonly problem?: "denied" | "unavailable";
        onChange(sharing: boolean): void;
    };
    /** Why the server cannot be told of a change now. */
    readonly unavailable?: string;
}

/**
 * Where the reader is, in Settings › Account: who sees it on their profile, and whether this
 * device adds what its own location service says to the server's estimate from the network.
 */
export function HappyAgentLocationSettings(props: HappyAgentLocationSettingsProps) {
    const id = useId();
    const words = t().settingsGeneral.location;
    const { device, profile } = props;
    return (
        <HappyAgentSettingsSection rows="cards" title={words.title}>
            {profile.error ? (
                <Banner tone="danger" title={t().common.state.notSaved}>
                    {profile.error}
                </Banner>
            ) : null}
            {device?.problem ? (
                <Banner tone="warning">
                    {device.problem === "denied" ? words.deviceDenied : words.deviceUnavailable}
                </Banner>
            ) : null}
            <HappyAgentSettingsGroup>
                <FormRow
                    control={
                        <Box className="happy-agent-settings__pending">
                            {profile.saving ? <Spinner size={16} /> : null}
                            <Switch
                                aria-label={words.profile}
                                checked={profile.shown}
                                disabled={
                                    profile.loading === true ||
                                    profile.saving === true ||
                                    props.unavailable !== undefined
                                }
                                id={`${id}-profile`}
                                onChange={profile.onChange}
                                size="small"
                            />
                        </Box>
                    }
                    description={props.unavailable ?? words.profileDescription}
                    htmlFor={`${id}-profile`}
                    label={words.profile}
                    setting="show-location"
                />
                {device ? (
                    <FormRow
                        control={
                            <Box className="happy-agent-settings__pending">
                                {device.starting ? <Spinner size={16} /> : null}
                                <Switch
                                    aria-label={words.device}
                                    checked={device.sharing || device.starting === true}
                                    id={`${id}-device`}
                                    onChange={device.onChange}
                                    size="small"
                                />
                            </Box>
                        }
                        description={words.deviceDescription}
                        htmlFor={`${id}-device`}
                        label={words.device}
                        setting="share-device-location"
                    />
                ) : null}
            </HappyAgentSettingsGroup>
        </HappyAgentSettingsSection>
    );
}
