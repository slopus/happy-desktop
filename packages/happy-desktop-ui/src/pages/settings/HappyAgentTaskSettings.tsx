import { t } from "happy-desktop-i18n";
import {
    HappyAgentAutoJoinSettings,
    type HappyAgentAutoJoinSettingsProps,
} from "./HappyAgentAutoJoinSettings";

export type HappyAgentTaskSettingsProps = HappyAgentAutoJoinSettingsProps;

/** One connection's per-user preference; the server owns all membership changes. */
export function HappyAgentTaskSettings(props: HappyAgentTaskSettingsProps) {
    const words = t().settingsGeneral.autoJoin;
    return (
        <HappyAgentAutoJoinSettings
            {...props}
            entity="task"
            label={words.tasks}
            description={words.description}
        />
    );
}
