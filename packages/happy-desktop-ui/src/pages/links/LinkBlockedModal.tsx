import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Button } from "../../Button";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";

/** Says a link the reader clicked opens nowhere, and why. */
export function LinkBlockedModal(props: { readonly children: ReactNode; onClose(): void }) {
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                footer={
                    <Button onClick={props.onClose} variant="primary">
                        {t().common.action.close}
                    </Button>
                }
                onClose={props.onClose}
                size="small"
                title={t().app.links.blockedTitle}
            >
                {props.children}
            </Modal>
        </ModalOverlay>
    );
}
