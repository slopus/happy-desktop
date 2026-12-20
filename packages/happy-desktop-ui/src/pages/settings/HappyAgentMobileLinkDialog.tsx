import { t } from "happy-desktop-i18n";
import { Button } from "../../Button";
import type { DesktopMobilePairingOptions, DesktopMobileSetupStep } from "../../DesktopMobileSetup";
import { MobileLinkCodes } from "../../MobileLinkCodes";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PairingActions, PairingResult } from "../../MobilePairingParts";

export interface HappyAgentMobileLinkDialogProps {
    readonly step: DesktopMobileSetupStep;
    /** The direct pairing code: MobilePairingOptions in its `dialog` layout. */
    readonly pairingOptions: DesktopMobilePairingOptions;
    readonly onContinue: () => void;
    /** Closes the dialog, by its close button, the dim, or Escape. */
    readonly onClose: () => void;
}

/**
 * Linking a phone from Settings › Mobile Access, in a dialog over the page:
 * one code (MobileLinkCodes), flat on the dialog. Once linked, one result takes the whole dialog, at the
 * same size.
 */
export function HappyAgentMobileLinkDialog(props: HappyAgentMobileLinkDialogProps) {
    const { step, pairingOptions } = props;
    const linked = step.kind === "connected" || pairingOptions.completed;
    const words = t().settingsGeneral.mobileLink;
    const result = linked ? (
        <PairingResult
            detail={
                step.kind !== "connected"
                    ? words.reachDirectly
                    : step.online
                      ? words.reachMobile
                      : (step.message ?? words.resumesOnline)
            }
            icon="checkmark-circle"
            title={words.linked}
            tone="success"
        >
            <PairingActions>
                <Button onClick={props.onContinue} variant="primary">
                    {t().common.action.done}
                </Button>
            </PairingActions>
        </PairingResult>
    ) : undefined;
    return (
        <ModalOverlay onDismiss={props.onClose}>
            <Modal
                className="happy-agent-mobile-link-dialog"
                data-testid="happy-mobile-link-dialog"
                onClose={props.onClose}
                size="large"
                title={linked ? words.linked : words.link}
            >
                <MobileLinkCodes
                    code={pairingOptions.view}
                    scanned={pairingOptions.verifying}
                    {...(result ? { result } : {})}
                />
            </Modal>
        </ModalOverlay>
    );
}
