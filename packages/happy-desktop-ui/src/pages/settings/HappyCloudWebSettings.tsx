import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyCloudWebSettingsProps {
    /** The server this page belongs to, shown as `@name`. */
    readonly serverName: string;
    onServerSwitch(): void;
    onSignOut(): void;
}

/** The web app's Happy Cloud session: go to another server, or sign out. */
export function HappyCloudWebSettings(props: HappyCloudWebSettingsProps) {
    const words = t().settingsGeneral.cloudWeb;
    return (
        <HappyAgentSettingsSection title="Happy Cloud">
            <FormRow
                control={
                    <Button onClick={props.onServerSwitch} size="small" variant="secondary">
                        {words.switchServer}
                    </Button>
                }
                description={words.switchServerDescription}
                label={`@${props.serverName}`}
            />
            <FormRow
                control={
                    <Button onClick={props.onSignOut} size="small" variant="secondary">
                        {t().common.action.signOut}
                    </Button>
                }
                description={words.signOutDescription}
                label={t().common.action.signOut}
            />
        </HappyAgentSettingsSection>
    );
}
