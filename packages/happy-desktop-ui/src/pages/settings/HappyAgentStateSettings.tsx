import { t } from "happy-desktop-i18n";
import { CopyButton } from "../../CopyButton";
import { FormRow } from "../../FormRow";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One named store snapshot, already serialized by whoever owns it. */
export interface HappyAgentStateDocument {
    /** What the snapshot is, in the words its owner uses. */
    readonly description: string;
    readonly id: string;
    readonly label: string;
    /** The snapshot as text. Pretty-printed JSON is what every caller sends. */
    readonly value: string;
}

export interface HappyAgentStateSettingsProps {
    readonly documents: readonly HappyAgentStateDocument[];
    /**
     * Saves the snapshots to a file and resolves with its path, which the button
     * copies instead of the text. Absent where the host cannot save a file.
     */
    readonly onPathWrite?: (text: string) => Promise<string>;
}

/**
 * Every live store snapshot this window can see, handed over whole rather than
 * shown. The snapshots live only in this window's memory, so the one useful
 * thing to do with them, pasting them into a bug report, is a single copy: each
 * store's own serialization, verbatim, under its name.
 */
export function HappyAgentStateSettings(props: HappyAgentStateSettingsProps) {
    const words = t().settingsGeneral.state;
    const count = props.documents.length;
    return (
        <HappyAgentSettingsSection title={words.title}>
            <FormRow
                control={
                    <CopyButton
                        caption={props.onPathWrite ? words.copyPath : t().common.action.copy}
                        copiedCaption={t().common.state.copied}
                        data-happy-desktop-ui="happy-agent-raw-state-copy"
                        label={props.onPathWrite ? words.copyFilePath : words.copyState}
                        text={() => {
                            const text = stateText(props.documents);
                            return props.onPathWrite ? props.onPathWrite(text) : text;
                        }}
                    />
                }
                description={
                    props.onPathWrite ? words.savedToFile({ count }) : words.heldInMemory({ count })
                }
                label={words.everySnapshot}
                setting="raw-state"
            />
        </HappyAgentSettingsSection>
    );
}

function stateText(documents: readonly HappyAgentStateDocument[]): string {
    return documents
        .map((document) => `# ${document.label} — ${document.description}\n${document.value}`)
        .join("\n\n");
}
