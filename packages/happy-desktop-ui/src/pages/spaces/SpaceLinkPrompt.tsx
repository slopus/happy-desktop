import { happyAgentComputerLinkRead, type HappyAgentComputerLink } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useContext } from "react";
import { Button } from "../../Button";
import { ComputerNamesContext } from "../../computerNames";
import { ConfirmPopover } from "../../ConfirmPopover";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import type { SpaceLink } from "./spaceFrameBridge";

/**
 * What a click on a link to a computer shows in a Space: which computer, and
 * the address there, before anything opens. A link that names no computer the
 * reader can use says so, and opens nothing.
 */
export function SpaceLinkPrompt(props: {
    readonly asked: SpaceLink;
    onOpen(link: HappyAgentComputerLink): void;
    onClose(): void;
}) {
    const computers = useContext(ComputerNamesContext);
    const words = t().app.links;
    const link = happyAgentComputerLinkRead(props.asked.computerId, props.asked.url);
    const name = link && computers?.get(link.computerId);
    if (!link || (computers && name === undefined))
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
                    title={words.blockedTitle}
                >
                    {link ? words.computerGone : words.noComputer}
                </Modal>
            </ModalOverlay>
        );
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <ConfirmPopover
                confirmLabel={t().common.action.open}
                data-testid="space-link-prompt"
                message={words.addressOnComputer({
                    address: link.url,
                    computer: name ?? words.unknownComputer,
                })}
                onCancel={props.onClose}
                onConfirm={() => {
                    props.onClose();
                    props.onOpen(link);
                }}
                title={words.openTitle}
            />
        </ModalOverlay>
    );
}
