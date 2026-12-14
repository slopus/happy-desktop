import { useCallback } from "react";
import { Button } from "../../Button";
import {
    cloudPhoneLinkPage,
    cloudPhoneManualPage,
    type CloudOnboardingPhoneSignIn,
    type CloudPhoneStore,
} from "../../CloudPhoneLink";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** Signing a phone in from Settings: the code and emoji, or the steps by hand. */
export type HappyAgentCloudPhoneLink =
    | { readonly kind: "code"; readonly phone: CloudOnboardingPhoneSignIn }
    /** Happy Cloud or this sign-in cannot sign a phone in from here. */
    | { readonly kind: "manual"; readonly stores: readonly CloudPhoneStore[] };

export interface HappyAgentCloudMobileSettingsProps {
    /** The server, as its rail tile names it. */
    readonly serverLabel: string;
    /** Why actions cannot currently reach this server. */
    readonly unavailable?: string;
    /**
     * Show QR code: a new code for this server, made only when pressed.
     * Absent where this app cannot make one: the steps to sign in by hand
     * stand in the row's place.
     */
    onLinkOpen?(): void;
    /** Where a phone gets Happy, for those steps. */
    readonly stores?: readonly CloudPhoneStore[];
    /** The open sign-in, shown in a dialog over the row; absent while closed. */
    readonly link?: HappyAgentCloudPhoneLink;
    /** The dialog's close button, the dim, or Escape: any code waiting is stopped. */
    onLinkClose(): void;
    /**
     * The dialog left the page by any way, closed, or Settings left or another
     * server opened: whoever owns its code stops it.
     */
    onLinkGone?(): void;
    onExternalOpen?(url: string): void;
}

/**
 * Mobile access for a Happy Cloud server: one row that signs a phone in to
 * this server with a code, on its own, whatever setup's phone step did. The
 * code, the four emoji and this computer's answer stand in a dialog over the
 * row, drawn as on that step.
 */
export function HappyAgentCloudMobileSettings(props: HappyAgentCloudMobileSettingsProps) {
    // A dialog's ref is detached only when the dialog goes or its owner
    // changes: one callback per `onLinkGone`, kept across renders.
    const linkGone = props.onLinkGone;
    const linkMount = useCallback(
        (element: HTMLDivElement | null) => (element && linkGone ? () => linkGone() : undefined),
        [linkGone],
    );
    const manual = props.onLinkOpen
        ? undefined
        : cloudPhoneManualPage(props.serverLabel, props.stores ?? [], props.onExternalOpen);
    const page = props.link
        ? props.link.kind === "code"
            ? cloudPhoneLinkPage(props.link.phone, props.serverLabel)
            : cloudPhoneManualPage(props.serverLabel, props.link.stores, props.onExternalOpen)
        : undefined;
    return (
        <>
            <HappyAgentSettingsSection rows="cards">
                <HappyAgentSettingsGroup>
                    {manual ? (
                        <>
                            <FormRow
                                align="start"
                                control={null}
                                description={manual.copy}
                                icon={<IconTile ionicon="phone-portrait-outline" tone="green" />}
                                label="Sign in on your phone"
                            />
                            <div
                                className="happy-agent-cloud-mobile-settings__manual"
                                data-testid="happy-cloud-mobile-settings-manual"
                            >
                                {manual.body}
                            </div>
                        </>
                    ) : (
                        <FormRow
                            align="start"
                            control={
                                <Button
                                    data-testid="happy-cloud-mobile-settings-link"
                                    disabled={props.unavailable !== undefined}
                                    icon="mobile"
                                    onClick={props.onLinkOpen}
                                    size="small"
                                    variant="primary"
                                >
                                    Show QR code
                                </Button>
                            }
                            description={
                                props.unavailable ??
                                `Scan with your phone to sign in to ${props.serverLabel}. Your phone confirms the emoji.`
                            }
                            icon={<IconTile ionicon="qr-code-outline" tone="green" />}
                            label="Sign in on your phone"
                        />
                    )}
                </HappyAgentSettingsGroup>
            </HappyAgentSettingsSection>
            {page ? (
                <ModalOverlay onDismiss={props.onLinkClose}>
                    <Modal
                        className="happy-agent-cloud-mobile-settings__link"
                        data-testid="happy-cloud-mobile-settings-dialog"
                        onClose={props.onLinkClose}
                        size="medium"
                        title={page.title}
                    >
                        <div
                            className="happy-agent-cloud-mobile-settings__link-body"
                            ref={linkMount}
                        >
                            <p className="happy-agent-cloud-mobile-settings__copy">{page.copy}</p>
                            {page.body}
                        </div>
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}
