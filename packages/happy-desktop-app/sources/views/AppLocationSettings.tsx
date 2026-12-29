import { useSyncExternalStore } from "react";
import type { HappyDeviceLocationStore, HappyLocationSharingStore } from "happy-desktop-state";
import { HappyAgentLocationSettings } from "happy-desktop-ui";

const subscribeNone = () => () => undefined;
const deviceNone = () => undefined;

/** The reader's location in Settings › Account, on a server that keeps one. */
export function AppLocationSettings(props: {
    readonly sharing: HappyLocationSharingStore;
    /** Absent where this device cannot read its own location. */
    readonly device: HappyDeviceLocationStore | undefined;
    readonly unavailable?: string;
}) {
    const { device, sharing } = props;
    const profile = useSyncExternalStore(sharing.subscribe, sharing.get, sharing.get);
    const own = useSyncExternalStore(
        device?.subscribe ?? subscribeNone,
        device?.get ?? deviceNone,
        device?.get ?? deviceNone,
    );
    return (
        <HappyAgentLocationSettings
            profile={{
                shown: profile.profileLocation,
                loading: profile.loading,
                saving: profile.saving,
                onChange: sharing.profileLocationUpdate,
                ...(profile.error === undefined ? {} : { error: profile.error }),
            }}
            {...(device && own ? { device: { ...own, onChange: device.sharingUpdate } } : {})}
            {...(props.unavailable === undefined ? {} : { unavailable: props.unavailable })}
        />
    );
}
