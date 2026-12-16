import type { HappyAgentAutomatonCreateDialog as HappyAgentAutomatonCreateDialogState } from "happy-desktop-state";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { TextField } from "../../TextField";

export interface HappyAgentAutomatonCreateDialogProps {
    /** The dialog as its store holds it, while it is open. */
    dialog: Extract<HappyAgentAutomatonCreateDialogState, { phase: "open" }>;
    onNameChange: (name: string) => void;
    onSubmit: () => void;
    onClose: () => void;
}

/**
 * HappyAgentAutomatonCreateDialog — where a new automaton is named. A name is
 * all it takes; what it works on is told in its chat once it exists. While
 * the server makes it, the dialog holds still and cannot be closed.
 */
export function HappyAgentAutomatonCreateDialog(props: HappyAgentAutomatonCreateDialogProps) {
    const { dialog } = props;
    const empty = dialog.name.trim() === "";
    return (
        <ModalOverlay onDismiss={dialog.busy ? undefined : props.onClose}>
            <Modal
                busy={dialog.busy}
                footer={
                    <>
                        <Button disabled={dialog.busy} onClick={props.onClose} variant="ghost">
                            Cancel
                        </Button>
                        <Button
                            data-testid="happy-automaton-create-submit"
                            disabled={empty || dialog.busy}
                            loading={dialog.busy}
                            onClick={props.onSubmit}
                        >
                            Create
                        </Button>
                    </>
                }
                icon="spark"
                onClose={props.onClose}
                size="small"
                title="New automaton"
            >
                <TextField
                    autoFocus
                    disabled={dialog.busy}
                    fullWidth
                    {...(dialog.error ? { error: dialog.error.message } : {})}
                    label="Name"
                    onSubmit={empty ? undefined : props.onSubmit}
                    onValueChange={props.onNameChange}
                    placeholder="Release watcher"
                    value={dialog.name}
                />
            </Modal>
        </ModalOverlay>
    );
}
