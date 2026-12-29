import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyCloudWebSettingsProps {
    /** The server this page belongs to, shown as `@name`. */
    readonly serverName: string;
    /** The web app's way to another server; the desktop app's is its sidebar. */
    onServerSwitch?(): void;
    onSignOut(): void;
}

/** The Happy Cloud session on this server: sign out and, in the web app, go to another server. */
export function HappyCloudWebSettings(props: HappyCloudWebSettingsProps) {
    const words = t().settingsGeneral.cloudWeb;
    return (
        <HappyAgentSettingsSection title="Happy Cloud">
            {props.onServerSwitch ? (
                <FormRow
                    control={
                        <Button onClick={props.onServerSwitch} size="small" variant="secondary">
                            {words.switchServer}
                        </Button>
                    }
                    description={words.switchServerDescription}
                    label={`@${props.serverName}`}
                    setting="switch-server"
                />
            ) : null}
            <FormRow
                control={
                    <Button onClick={props.onSignOut} size="small" variant="secondary">
                        {t().common.action.signOut}
                    </Button>
                }
                description={
                    props.onServerSwitch
                        ? words.signOutDescription
                        : words.signOutComputerDescription
                }
                label={props.onServerSwitch ? t().common.action.signOut : `@${props.serverName}`}
                setting="sign-out"
            />
        </HappyAgentSettingsSection>
    );
}
