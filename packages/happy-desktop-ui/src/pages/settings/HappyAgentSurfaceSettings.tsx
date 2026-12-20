import { t } from "happy-desktop-i18n";
import {
    HappyAgentAutoJoinSettings,
    type HappyAgentAutoJoinSettingsProps,
} from "./HappyAgentAutoJoinSettings";

export type HappyAgentSurfaceSettingsProps = HappyAgentAutoJoinSettingsProps;

/** One connection's per-user preference; the server owns all membership changes. */
export function HappyAgentSurfaceSettings(props: HappyAgentSurfaceSettingsProps) {
    const words = t().settingsGeneral.autoJoin;
    return (
        <HappyAgentAutoJoinSettings
            {...props}
            entity="Surface"
            label={words.surfaces}
            description={words.description}
            unsupportedMessage={words.updateAgent}
        />
    );
}
