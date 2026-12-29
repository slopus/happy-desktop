import { useCallback, useId } from "react";
import type { GptLiveAccount } from "happy-desktop-state";
import { FormRow } from "./FormRow";
import { Select } from "./Select";
import { Switch } from "./Switch";
import { HappyAgentSettingsSection } from "./pages/settings/HappyAgentSettingsShell";
import { t } from "happy-desktop-i18n";

export interface GptLiveSettingsProps {
    enabled: boolean;
    onEnabledChange(enabled: boolean): void;
    accounts?: readonly GptLiveAccount[];
    accountId?: string;
    checking?: boolean;
    /** Show and read the account picker before calls are enabled. */
    accountsVisible?: boolean;
    /** The opt-in prerequisite for enabling calls, if one is missing. */
    callsUnavailable?: string;
    onAccountSelect?(id: string): void;
    onAccountsRead?(): void;
}

/** Window-level voice preference and the account used by the footer phone. */
export function GptLiveSettings(props: GptLiveSettingsProps) {
    const switchId = useId();
    const { enabled, accountsVisible, onAccountsRead } = props;
    const accountsMount = useCallback(
        (node: HTMLDivElement | null) => {
            if (node && (enabled || accountsVisible)) onAccountsRead?.();
        },
        [enabled, accountsVisible, onAccountsRead],
    );
    return (
        <div ref={accountsMount} className="happy-gpt-live-settings">
            <HappyAgentSettingsSection title={t().conversation.gptLive.calls}>
                <FormRow
                    control={
                        <Switch
                            aria-label={t().conversation.gptLive.enable}
                            checked={props.enabled}
                            disabled={props.callsUnavailable !== undefined}
                            id={switchId}
                            onChange={props.onEnabledChange}
                            size="small"
                        />
                    }
                    description={
                        props.callsUnavailable ?? t().conversation.gptLive.enableDescription
                    }
                    htmlFor={switchId}
                    label={t().conversation.gptLive.voiceCalls}
                    setting="voice-calls"
                />
                {props.enabled || props.accountsVisible ? (
                    <FormRow
                        label={t().conversation.gptLive.account}
                        setting="voice-account"
                        description={
                            props.accounts?.find((account) => account.id === props.accountId)
                                ?.kind === "api"
                                ? t().conversation.gptLive.billedToApi
                                : undefined
                        }
                        control={
                            <Select
                                aria-label={t().conversation.gptLive.voiceAccount}
                                value={props.accountId}
                                onValueChange={props.onAccountSelect}
                                options={(props.accounts ?? []).map((account) => ({
                                    value: account.id,
                                    label: account.label,
                                }))}
                                placeholder={
                                    props.checking
                                        ? t().conversation.gptLive.checkingAccounts
                                        : t().conversation.gptLive.chooseAccount
                                }
                                disabled={props.checking}
                                size="small"
                                width={260}
                            />
                        }
                    />
                ) : null}
            </HappyAgentSettingsSection>
        </div>
    );
}
