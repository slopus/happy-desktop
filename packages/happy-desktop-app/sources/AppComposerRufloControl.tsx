import { useSyncExternalStore } from "react";
import type {
    HappyAgentRufloSettingsSnapshot,
    HappyAgentRufloSettingsStore,
} from "happy-desktop-state";
import { ComposerRufloControl } from "happy-desktop-ui";

const LOADING: HappyAgentRufloSettingsSnapshot = { status: "loading" };
const loading = () => LOADING;
const noSubscribe = () => () => undefined;

/**
 * The composer's Ruflo switch, read from the person's general Ruflo setting.
 * No Ruflo runtime exists on this computer, so a conversation is always off:
 * "On" says the general switch is off, or, with it on, that Ruflo cannot run here.
 */
export function AppComposerRufloControl(props: { store?: HappyAgentRufloSettingsStore }) {
    const store = props.store;
    const snapshot = useSyncExternalStore(
        store?.subscribe ?? noSubscribe,
        store?.get ?? loading,
        store?.get ?? loading,
    );
    const enabled = snapshot.status === "ready" && snapshot.settings.enabled;
    return (
        <ComposerRufloControl
            onUnavailable={enabled ? "not available on this computer" : "turned off in Settings"}
        />
    );
}
