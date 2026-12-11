import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { SegmentedControl } from "../../SegmentedControl";
import { TextField } from "../../TextField";

export interface HappyAgentCloudGroupCreateDialogProps {
    /** Whose the new group is: the team's, or the reader's own. */
    readonly to: "team" | "private";
    /** Whether the reader may choose between the two; otherwise `to` is the only one. */
    readonly scopeChoice: boolean;
    /** The group is being created. */
    readonly busy?: boolean;
    readonly error?: { readonly title: string; readonly message: string };
    onScopeChange: (to: "team" | "private") => void;
    onCreate: (name: string) => void;
    onClose: () => void;
}

/**
 * Naming a new group of accounts: the team's, which every agent on the team
 * can run on, or the reader's own. Accounts are added to it, or dragged into
 * it, once it is there.
 */
export function HappyAgentCloudGroupCreateDialog(props: HappyAgentCloudGroupCreateDialogProps) {
    const [name, setName] = useState("");
    const busy = props.busy === true;
    const named = name.trim() !== "";
    const close = (): void => {
        if (!busy) props.onClose();
    };
    const create = (): void => {
        if (named && !busy) props.onCreate(name);
    };
    return (
        <ModalOverlay onDismiss={close}>
            <Modal
                busy={busy}
                footer={
                    <Button
                        disabled={!named && !busy}
                        loading={busy}
                        onClick={create}
                        variant="primary"
                    >
                        Create group
                    </Button>
                }
                icon="plus"
                onClose={close}
                size="medium"
                title="New group"
            >
                <Box
                    className="happy-agent-ai-provider-dialogs__dialog"
                    data-happy-desktop-ui="happy-agent-cloud-group-create"
                >
                    {props.error ? (
                        <Banner tone="danger" title={props.error.title}>
                            {props.error.message}
                        </Banner>
                    ) : null}
                    {props.scopeChoice ? (
                        <SegmentedControl
                            aria-label="Whose group"
                            disabled={busy}
                            onChange={(to) =>
                                props.onScopeChange(to === "private" ? "private" : "team")
                            }
                            segments={[
                                { value: "team", label: "Team" },
                                { value: "private", label: "Personal" },
                            ]}
                            size="small"
                            value={props.to}
                        />
                    ) : null}
                    <TextField
                        autoFocus
                        disabled={busy}
                        fullWidth
                        hint={
                            props.to === "team"
                                ? "Agents on the team that are pointed at this group run on its accounts."
                                : "Only your agents run on its accounts."
                        }
                        label="Group name"
                        onSubmit={create}
                        onValueChange={setName}
                        value={name}
                    />
                </Box>
            </Modal>
        </ModalOverlay>
    );
}
