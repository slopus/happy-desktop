import { t } from "happy-desktop-i18n";
import { FormRow } from "../../FormRow";
import { Switch } from "../../Switch";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentConsoleWatchSettingsProps {
    readonly enabled: boolean;
    readonly onEnabledChange: (enabled: boolean) => void;
}

const CONTROL_ID = "happy-agent-settings-console-watch";

/**
 * The preview-build switch for the status bar's console mark. Off, nothing in
 * the window is observed; on, console errors and warnings are counted there.
 */
export function HappyAgentConsoleWatchSettings(props: HappyAgentConsoleWatchSettingsProps) {
    const words = t().settingsGeneral.consoleWatch;
    return (
        <HappyAgentSettingsSection description={words.description} title={words.title}>
            <FormRow
                control={
                    <Switch
                        aria-label={words.show}
                        checked={props.enabled}
                        id={CONTROL_ID}
                        onChange={props.onEnabledChange}
                        size="small"
                    />
                }
                description={words.showDescription}
                htmlFor={CONTROL_ID}
                label={words.show}
                setting="console-watch"
            />
        </HappyAgentSettingsSection>
    );
}
