import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentAccountSettingsProps {
    readonly status: "loading" | "disconnected" | "authorizing" | "connected" | "unavailable";
    readonly authorizationCompleting?: boolean;
    readonly authorizationStarting?: boolean;
    readonly disconnecting?: boolean;
    readonly email?: string;
    readonly error?: string;
    readonly unavailable?: string;
    onConnect(): void;
    onDisconnect(): void;
}

/** The WorkOS account has only two actions: connect and disconnect. */
export function HappyAgentAccountSettings(props: HappyAgentAccountSettingsProps) {
    const words = t().settingsAccess.account;
    const connected = props.status === "connected";
    return (
        <HappyAgentSettingsSection rows="cards">
            {props.unavailable ? (
                <Banner tone="warning" title={words.unavailable}>
                    {props.unavailable}
                </Banner>
            ) : null}
            {props.error ? (
                <Banner tone="danger" title={words.failed}>
                    {props.error}
                </Banner>
            ) : null}
            <HappyAgentSettingsGroup>
                <FormRow
                    icon={<IconTile ionicon="person-circle-outline" tone="blue" />}
                    label={words.label}
                    setting="happy-account"
                    description={accountDescription(props)}
                    control={
                        <Button
                            disabled={
                                props.unavailable !== undefined || props.status === "unavailable"
                            }
                            icon={connected ? "unlink" : undefined}
                            loading={
                                props.status === "loading" ||
                                props.authorizationStarting ||
                                props.authorizationCompleting ||
                                props.disconnecting
                            }
                            onClick={connected ? props.onDisconnect : props.onConnect}
                            size="small"
                            variant={connected ? "secondary" : "primary"}
                        >
                            {connected ? t().common.action.disconnect : words.connect}
                        </Button>
                    }
                />
            </HappyAgentSettingsGroup>
        </HappyAgentSettingsSection>
    );
}

function accountDescription(props: HappyAgentAccountSettingsProps): string {
    const words = t().settingsAccess.account;
    switch (props.status) {
        case "loading":
            return words.checking;
        case "disconnected":
            return words.signInWorkOs;
        case "authorizing":
            return props.authorizationCompleting ? words.completing : words.finishInBrowser;
        case "connected":
            return props.email ?? words.connected;
        case "unavailable":
            return words.authUnavailable;
    }
}
