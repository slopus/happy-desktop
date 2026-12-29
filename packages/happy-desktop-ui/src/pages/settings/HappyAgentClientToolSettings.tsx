import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentClientToolSettingsProps {
    /** The tools always allowed on this server, each named in the reader's language. */
    readonly tools: readonly { readonly id: string; readonly label: string }[];
    onRemove(id: string): void;
}

/**
 * C-423 HappyAgentClientToolSettings — Settings › General: what agents on this
 * server may do in the app without asking, each taken back with one press.
 */
export function HappyAgentClientToolSettings(props: HappyAgentClientToolSettingsProps) {
    const words = t().app.clientTools.settings;
    return (
        <HappyAgentSettingsSection description={words.description} title={words.title}>
            {props.tools.length === 0 ? (
                <FormRow control={null} label={words.none} setting="always-allowed-tools" />
            ) : (
                props.tools.map((tool) => (
                    <FormRow
                        control={
                            <Button
                                onClick={() => props.onRemove(tool.id)}
                                size="small"
                                variant="secondary"
                            >
                                {words.remove}
                            </Button>
                        }
                        key={tool.id}
                        label={tool.label}
                        setting="always-allowed-tools"
                    />
                ))
            )}
        </HappyAgentSettingsSection>
    );
}
