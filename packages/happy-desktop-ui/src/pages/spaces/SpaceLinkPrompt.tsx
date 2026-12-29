import { happyAgentComputerLinkRead, type HappyAgentComputerLink } from "happy-desktop-state";
import { t } from "happy-desktop-i18n";
import { useContext } from "react";
import { ComputerNamesContext } from "../../computerNames";
import { ConfirmPopover } from "../../ConfirmPopover";
import { ModalOverlay } from "../../ModalOverlay";
import { LinkBlockedModal } from "../links/LinkBlockedModal";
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
    // The prompt waits for the computers' names: it always says which one it is.
    if (link && !computers) return null;
    const name = link && computers?.get(link.computerId);
    if (!link || name === undefined)
        return (
            <LinkBlockedModal onClose={props.onClose}>
                {link ? words.computerGone : words.noComputer}
            </LinkBlockedModal>
        );
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <ConfirmPopover
                confirmLabel={t().common.action.open}
                data-testid="space-link-prompt"
                message={words.addressOnComputer({
                    address: link.url,
                    computer: name,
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
