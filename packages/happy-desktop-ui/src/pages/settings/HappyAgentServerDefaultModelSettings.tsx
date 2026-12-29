import { useState } from "react";
import { t } from "happy-desktop-i18n";
import { Banner } from "../../Banner";
import {
    ComposerModelControl,
    type ComposerModelControlProps,
    type ComposerModelSelection,
} from "../../ComposerModelControl";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export type HappyAgentServerDefaultModelSettingsProps = {
    /** The picker over the team's accounts, on what the server starts a conversation on now. */
    model: Omit<ComposerModelControlProps, "onSelect" | "disabled">;
    /** The reader may only see the default. */
    readOnly?: boolean;
    unavailable?: boolean;
    /** Saves a new default for the server; a rejection's message is shown under the row. */
    onSave(selection: ComposerModelSelection): Promise<void>;
};

/**
 * The model, account group and effort a whole server starts a conversation on
 * for people who have pinned and picked nothing. The picker keeps showing the
 * saved default until the server has taken a new one.
 */
export function HappyAgentServerDefaultModelSettings(
    props: HappyAgentServerDefaultModelSettingsProps,
) {
    const words = t().settingsGeneral.general;
    const [save, setSave] = useState<{ pending: boolean; error?: string }>({ pending: false });
    return (
        <HappyAgentSettingsSection title={words.newSessions}>
            <FormRow
                control={
                    <ComposerModelControl
                        {...props.model}
                        data-testid="happy-agent-settings-server-default-model"
                        opensBelow
                        disabled={props.readOnly || props.unavailable || save.pending}
                        onSelect={(selection) => {
                            setSave({ pending: true });
                            props.onSave(selection).then(
                                () => setSave({ pending: false }),
                                (error: unknown) =>
                                    setSave({
                                        pending: false,
                                        error:
                                            error instanceof Error && error.message
                                                ? error.message
                                                : words.serverDefaultFailed,
                                    }),
                            );
                        }}
                    />
                }
                description={words.serverDefaultDescription}
                label={words.serverDefault}
                setting="server-default-model"
            />
            {save.error ? (
                <Banner tone="danger" title={t().settingsGeneral.aiProviders.notChanged}>
                    {save.error}
                </Banner>
            ) : null}
        </HappyAgentSettingsSection>
    );
}
