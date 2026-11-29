import {
    CloudOnboardingProviderRows,
    type CloudOnboardingProviderRow,
} from "../../CloudOnboardingProviderRows";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";

export interface HappyAgentProviderConnectDialogProps {
    /** The providers, as onboarding's AI step lists them. */
    readonly rows: readonly CloudOnboardingProviderRow[];
    onClose(): void;
}

/**
 * Settings › Inference's "Add provider": the provider rows Happy Cloud
 * onboarding connects AI with, in a dialog. Choosing one closes it for that
 * provider's own dialog, the one onboarding opens, so adding one later looks
 * and works as it did on the first day.
 */
export function HappyAgentProviderConnectDialog(props: HappyAgentProviderConnectDialogProps) {
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                className="happy-agent-provider-connect"
                data-testid="happy-agent-provider-connect"
                onClose={props.onClose}
                size="medium"
                subheader={
                    <span className="happy-agent-provider-connect__copy">
                        Use a plan you already pay for, or an API key.
                    </span>
                }
                title="Connect your AI"
            >
                <CloudOnboardingProviderRows
                    rows={props.rows.map((row) =>
                        row.onOpen
                            ? {
                                  ...row,
                                  onOpen: () => {
                                      props.onClose();
                                      row.onOpen?.();
                                  },
                              }
                            : row,
                    )}
                />
            </Modal>
        </ModalOverlay>
    );
}
