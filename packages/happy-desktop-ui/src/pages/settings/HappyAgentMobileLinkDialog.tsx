import { Button } from "../../Button";
import type {
    DesktopMobileLinkCodes,
    DesktopMobilePairingOptions,
    DesktopMobileSetupStep,
} from "../../DesktopMobileSetup";
import { MobileLegacyLinkCodes } from "../../MobileLegacyLinkCodes";
import { MobileLinkCodes } from "../../MobileLinkCodes";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { PairingActions, PairingResult } from "../../MobilePairingParts";

export interface HappyAgentMobileLinkDialogProps {
    readonly step: DesktopMobileSetupStep;
    /** The direct pairing code: MobilePairingOptions in its `dialog` layout. */
    readonly pairingOptions: DesktopMobilePairingOptions;
    /** How the dialog draws its codes (`DesktopMobileLinkCodes`); `one-code` by default. */
    readonly linkCodes?: DesktopMobileLinkCodes;
    readonly onContinue: () => void;
    /** Closes the dialog, by its close button, the dim, or Escape. */
    readonly onClose: () => void;
}

/**
 * Linking a phone from Settings › Mobile Access, in a dialog over the page:
 * one code (MobileLinkCodes), or the legacy two steps (MobileLegacyLinkCodes),
 * flat on the dialog. Once linked, one result takes the whole dialog, at the
 * same size.
 */
export function HappyAgentMobileLinkDialog(props: HappyAgentMobileLinkDialogProps) {
    const { step, pairingOptions } = props;
    const linked = step.kind === "connected" || pairingOptions.completed;
    const result = linked ? (
        <PairingResult
            detail={
                step.kind !== "connected"
                    ? "Your phone can now reach this computer directly."
                    : step.online
                      ? "Happy Mobile can now reach this computer."
                      : (step.message ?? "Remote control resumes when your computer is online.")
            }
            icon="checkmark-circle"
            title="Mobile app linked"
            tone="success"
        >
            <PairingActions>
                <Button onClick={props.onContinue} variant="primary">
                    Done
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
                title={linked ? "Mobile app linked" : "Link mobile app"}
            >
                {props.linkCodes === "legacy-two-codes" ? (
                    <MobileLegacyLinkCodes
                        pairing={pairingOptions.view}
                        scanned={pairingOptions.verifying}
                        {...(result ? { result } : {})}
                    />
                ) : (
                    <MobileLinkCodes
                        code={pairingOptions.view}
                        scanned={pairingOptions.verifying}
                        {...(result ? { result } : {})}
                    />
                )}
            </Modal>
        </ModalOverlay>
    );
}
