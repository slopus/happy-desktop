import { t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import { Banner } from "./Banner";
import { Box } from "./Box";
import { Button } from "./Button";
import { Modal } from "./Modal";
import { ModalOverlay } from "./ModalOverlay";

export interface MobileAccessConfirmationState {
    readonly kind: "disconnect";
    readonly pending: boolean;
    readonly error?: string;
}

export interface MobileAccessConfirmationProps {
    readonly confirmation: MobileAccessConfirmationState;
    readonly "data-testid"?: string;
    /**
     * Whether Disconnect deletes this computer, and the chats it published,
     * from the Happy account. Older Happy Agents only forget their pairing, and
     * the dialog describes whichever of the two will actually happen.
     */
    readonly removesComputer?: boolean;
    onCancel(): void;
    onConfirm(): void;
}

/**
 * C-285 MobileAccessConfirmation — the destructive confirmation of Mobile
 * Access. It names what changes and what stays, in terms of what the operation
 * actually does: disconnecting removes this computer and the chats it published
 * from the Happy account, and nothing else (an older Happy Agent only forgets
 * its pairing, and says so). It never claims to revoke a phone. Presentational
 * and fully controlled; the dim cancels unless a request is in flight.
 */
export function MobileAccessConfirmation(props: MobileAccessConfirmationProps) {
    const { confirmation } = props;
    const cancel = confirmation.pending ? undefined : props.onCancel;
    const removes = props.removesComputer === true;
    const words = t().onboarding.mobileAccess;
    return (
        <ModalOverlay onDismiss={cancel}>
            <Modal
                className="happy-mobile-access-confirmation"
                data-testid={props["data-testid"]}
                footer={
                    <Box className="happy-mobile-access-confirmation__actions">
                        <Button
                            disabled={confirmation.pending}
                            onClick={props.onCancel}
                            variant="ghost"
                        >
                            {t().common.action.cancel}
                        </Button>
                        <Button
                            data-testid="mobile-access-confirm"
                            disabled={confirmation.pending}
                            onClick={props.onConfirm}
                            variant="danger"
                        >
                            {confirmation.pending
                                ? removes
                                    ? words.removing
                                    : words.disconnecting
                                : t().common.action.disconnect}
                        </Button>
                    </Box>
                }
                icon="unlink"
                onClose={cancel}
                size="medium"
                title={words.title}
                tone="danger"
            >
                <Box className="happy-mobile-access-confirmation__body">
                    {confirmation.error ? (
                        <Banner
                            tone="danger"
                            title={removes ? words.removeFailed : words.disconnectFailed}
                        >
                            {confirmation.error}
                        </Banner>
                    ) : null}
                    {removes ? <RemoveComputerBody /> : <DisconnectBody />}
                </Box>
            </Modal>
        </ModalOverlay>
    );
}

function DisconnectBody() {
    const words = t().onboarding.mobileAccess;
    return (
        <>
            <p className="happy-mobile-access-confirmation__lead">{words.disconnectLead}</p>
            <Group title={words.stays}>
                <ul className="happy-mobile-access-confirmation__list">
                    <li>{words.accountAndPhones}</li>
                    <li>{words.historyOnPhones}</li>
                    <li>{words.sessionsRunning}</li>
                </ul>
            </Group>
            <p className="happy-mobile-access-confirmation__note">{words.disconnectNote}</p>
        </>
    );
}

function RemoveComputerBody() {
    const words = t().onboarding.mobileAccess;
    return (
        <>
            <p className="happy-mobile-access-confirmation__lead">{words.removeLead}</p>
            <Group title={words.removed}>
                <ul className="happy-mobile-access-confirmation__list">
                    <li>{words.computerOnPhones}</li>
                    <li>{words.publishedChats}</li>
                </ul>
            </Group>
            <Group title={words.stays}>
                <ul className="happy-mobile-access-confirmation__list">
                    <li>{words.accountAndPhones}</li>
                    <li>{words.sessionsAndHistory}</li>
                    <li>{words.otherComputers}</li>
                </ul>
            </Group>
            <p className="happy-mobile-access-confirmation__note">{words.removeNote}</p>
        </>
    );
}

function Group(props: { readonly title: string; readonly children: ReactNode }) {
    return (
        <Box className="happy-mobile-access-confirmation__group">
            <span className="happy-mobile-access-confirmation__group-title">{props.title}</span>
            {props.children}
        </Box>
    );
}
