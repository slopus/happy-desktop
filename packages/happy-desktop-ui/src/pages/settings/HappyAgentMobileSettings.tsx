import { formatDate, t } from "happy-desktop-i18n";
import type { ReactNode } from "react";
import type { BadgeVariant } from "../../Badge";
import { Banner } from "../../Banner";
import { Button } from "../../Button";
import { Box } from "../../Box";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import {
    MobileAccessConfirmation,
    type MobileAccessConfirmationState,
} from "../../MobileAccessConfirmation";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { HappyAgentSettingsGroup, HappyAgentSettingsSection } from "./HappyAgentSettingsShell";
import { HappyAgentSettingsStatus } from "./HappyAgentSettingsStatus";

export type HappyAgentMobileStatus =
    | "loading"
    | "disabled"
    | "disconnected"
    | "pairing"
    | "connecting"
    | "connected"
    | "failed"
    | "unavailable";

export interface HappyAgentMobileSettingsProps {
    /** Undefined until Happy Agent has reported its durable configuration. */
    readonly configured?: boolean;
    readonly status: HappyAgentMobileStatus;
    /** When the integration last changed, as the Agent reports it (epoch ms). */
    readonly updatedAt?: number;
    readonly disconnecting?: boolean;
    /** True while Happy Agent is asked to connect a saved pairing again. */
    readonly pairingStarting?: boolean;
    /** Why the live integration state could not be read. */
    readonly error?: string;
    /** Why the last disconnect attempt was refused. */
    readonly disconnectError?: string;
    /** Detail Happy Agent reported for a failed or disconnected integration. */
    readonly message?: string;
    /**
     * Whether Disconnect deletes this computer, and the chats it published,
     * from the Happy account. Older Happy Agents only forget their pairing.
     */
    readonly removesComputer?: boolean;
    /**
     * This window asked to remove the computer and Happy could not confirm it.
     * The pairing stays saved and closed until the removal is retried or
     * abandoned; `message` carries the Agent's reason.
     */
    readonly removalIncomplete?: boolean;
    /** Why actions cannot currently reach this Happy Agent. */
    readonly unavailable?: string;
    /** The open destructive confirmation, if any. */
    readonly management?: MobileAccessConfirmationState;
    /** Opens the disconnect confirmation. */
    onDisconnect(): void;
    /** Retries a refused removal without asking again; the person already confirmed. */
    onRemovalRetry?(): void;
    /** Keeps a saved pairing and connects it again. */
    onReconnect?(): void;
    onManagementCancel?(): void;
    onManagementConfirm?(): void;
    /** Opens pairing: the direct code. */
    onPairingOptionsOpen(): void;
    /**
     * This computer is already linked through the Happy server, so phones on
     * the account already see it: connecting offers only the direct code, and
     * the link stays as it is.
     */
    readonly pairingDirectOnly?: boolean;
    /**
     * This Happy Agent reports every way of pairing a phone this window offers
     * turned off, so Connect a phone is left out.
     */
    readonly pairingOff?: boolean;
    /**
     * The open pairing (MobilePairingOptions in its `dialog` layout), shown in
     * a dialog over the page, so the page stays one flat list of rows.
     */
    readonly pairingOptions?: ReactNode;
    /** Closes the pairing dialog, by its close button, the dim, or Escape. */
    onPairingOptionsClose?(): void;
    /**
     * The direct connection's section body (MobileDirectConnectionSection);
     * absent leaves the section out.
     */
    readonly direct?: ReactNode;
}

interface MobileState {
    readonly label: string;
    readonly variant: BadgeVariant;
    readonly description: string;
}

/**
 * The Mobile Access category: connecting a phone, then only what is linked — the
 * relay when it is, each directly paired phone — and any error; and removal.
 */
export function HappyAgentMobileSettings(props: HappyAgentMobileSettingsProps) {
    const mobile = mobileState(props);
    const blocked = props.unavailable !== undefined;
    const paired = props.configured === true;
    const words = t().settingsGeneral.mobile;
    const pairingTitle = props.pairingDirectOnly ? words.connectDirectly : words.connect;
    return (
        <>
            <HappyAgentSettingsSection rows="cards">
                {props.unavailable ? (
                    <Banner tone="warning" title={words.agentUnavailable}>
                        {props.unavailable}
                    </Banner>
                ) : null}
                {props.pairingOff ? (
                    <p
                        className="happy-agent-mobile-settings__off"
                        data-testid="happy-mobile-settings-pairing-off"
                    >
                        {words.pairingOff}
                    </p>
                ) : null}
                {props.error ? (
                    <Banner tone="danger" title={words.statusUnavailable}>
                        {props.error}
                    </Banner>
                ) : null}
                {props.removalIncomplete ? (
                    <Box
                        className="happy-agent-mobile-settings__removal"
                        data-testid="happy-mobile-settings-removal-incomplete"
                    >
                        <Banner tone="danger" title={words.removeFailed}>
                            {props.message ?? props.disconnectError}
                        </Banner>
                        <Box className="happy-agent-mobile-settings__removal-actions">
                            <Button
                                disabled={blocked || props.pairingStarting === true}
                                onClick={() => props.onReconnect?.()}
                                size="small"
                                variant="ghost"
                            >
                                {words.keepLinked}
                            </Button>
                            <Button
                                disabled={blocked || props.pairingStarting === true}
                                loading={props.disconnecting}
                                onClick={() => props.onRemovalRetry?.()}
                                size="small"
                                variant="primary"
                            >
                                {t().common.action.tryAgain}
                            </Button>
                        </Box>
                    </Box>
                ) : props.disconnectError ? (
                    <Banner tone="danger" title={words.pairingNotRemoved}>
                        {props.disconnectError}
                    </Banner>
                ) : null}
                {props.pairingOff && !relayShown(props) && props.direct === undefined ? null : (
                    <HappyAgentSettingsGroup>
                        {props.pairingOff ? null : (
                            <FormRow
                                align="start"
                                control={
                                    <Button
                                        disabled={blocked}
                                        icon={props.pairingDirectOnly ? "mobile" : "link"}
                                        onClick={props.onPairingOptionsOpen}
                                        size="small"
                                        variant="primary"
                                    >
                                        {props.pairingDirectOnly
                                            ? words.showQr
                                            : words.connectPhone}
                                    </Button>
                                }
                                description={
                                    props.pairingDirectOnly
                                        ? words.directDescription
                                        : words.scanDescription
                                }
                                icon={<IconTile ionicon="qr-code-outline" tone="green" />}
                                label={pairingTitle}
                                setting="connect-phone"
                            />
                        )}
                        {relayShown(props) ? (
                            <FormRow
                                control={
                                    <HappyAgentSettingsStatus
                                        label={mobile.label}
                                        variant={mobile.variant}
                                    />
                                }
                                description={
                                    props.status === "connected"
                                        ? words.relayConnected
                                        : statusDetail(mobile.description, props)
                                }
                                icon={<IconTile ionicon="cloud-outline" tone="blue" />}
                                label={words.happyServer}
                                setting="happy-server-link"
                            />
                        ) : null}
                        {props.direct}
                    </HappyAgentSettingsGroup>
                )}
            </HappyAgentSettingsSection>
            {paired ? (
                <HappyAgentSettingsSection>
                    <FormRow
                        align="start"
                        control={
                            <Button
                                disabled={blocked}
                                icon="unlink"
                                loading={props.disconnecting}
                                onClick={props.onDisconnect}
                                size="small"
                                variant="danger"
                            >
                                {words.disconnect}
                            </Button>
                        }
                        description={
                            props.removesComputer
                                ? words.disconnectRemoves
                                : words.disconnectForgets
                        }
                        icon={<IconTile icon="unlink" tone="red" />}
                        label={words.disconnectComputer}
                        setting="disconnect-computer"
                    />
                </HappyAgentSettingsSection>
            ) : null}
            {props.pairingOptions && !props.pairingOff ? (
                <ModalOverlay onDismiss={() => props.onPairingOptionsClose?.()}>
                    <Modal
                        className="happy-agent-mobile-settings__pairing"
                        data-testid="happy-mobile-settings-pairing"
                        onClose={() => props.onPairingOptionsClose?.()}
                        size="medium"
                        title={pairingTitle}
                    >
                        {props.pairingOptions}
                    </Modal>
                </ModalOverlay>
            ) : null}
            {props.management ? (
                <MobileAccessConfirmation
                    confirmation={props.management}
                    data-testid="happy-mobile-settings-confirmation"
                    removesComputer={props.removesComputer === true}
                    onCancel={() => props.onManagementCancel?.()}
                    onConfirm={() => props.onManagementConfirm?.()}
                />
            ) : null}
        </>
    );
}

function mobileState(props: HappyAgentMobileSettingsProps): MobileState {
    const words = t().settingsGeneral.mobile;
    switch (props.status) {
        case "loading":
            return {
                label: words.checking,
                variant: "neutral",
                description: words.checkingDescription,
            };
        case "unavailable":
            return {
                label: words.unavailable,
                variant: "neutral",
                description: words.unavailableDescription,
            };
        case "disabled":
            return {
                label: words.disabled,
                variant: "neutral",
                description: words.disabledDescription,
            };
        case "pairing":
            return {
                label: words.waiting,
                variant: "info",
                description: words.waitingDescription,
            };
        case "connected":
            return {
                label: words.connected,
                variant: "success",
                description: words.connectedDescription,
            };
        case "connecting":
            return {
                label: words.reconnecting,
                variant: "info",
                description: words.reconnectingDescription,
            };
        case "disconnected":
            return props.configured === true
                ? {
                      label: words.offline,
                      variant: "warning",
                      description: words.offlineDescription,
                  }
                : props.configured === false
                  ? {
                        label: words.notSetUp,
                        variant: "neutral",
                        description: words.notSetUpDescription,
                    }
                  : {
                        label: words.checking,
                        variant: "neutral",
                        description: words.checkingPairingDescription,
                    };
        case "failed":
            if (props.configured === true && props.removalIncomplete)
                return {
                    label: words.removalIncomplete,
                    variant: "warning",
                    description: words.removalIncompleteDescription,
                };
            return props.configured === true
                ? {
                      label: words.cantConnect,
                      variant: "danger",
                      description: words.cantConnectDescription,
                  }
                : {
                      label: words.notSetUp,
                      variant: "neutral",
                      description: words.lastAttemptDescription,
                  };
    }
}

/**
 * Whether the relay has anything to say: it is linked, or it is in a state worth
 * knowing about. An unlinked relay that is merely idle, or turned off, is left out.
 */
function relayShown(props: HappyAgentMobileSettingsProps): boolean {
    if (props.configured === true) return true;
    // A relay the Happy Agent turned off is not offered, so it is not shown.
    return (
        props.status !== "loading" && props.status !== "disconnected" && props.status !== "disabled"
    );
}

/** The state line, the Agent's own detail, and when the Agent last saw it change. */
function statusDetail(description: string, props: HappyAgentMobileSettingsProps): string {
    const parts = [description];
    // The removal banner already says it; the status line does not repeat it.
    if (
        props.message &&
        !props.removalIncomplete &&
        (props.status === "failed" || props.status === "disconnected")
    )
        parts.push(props.message);
    if (props.updatedAt !== undefined)
        parts.push(
            t().settingsGeneral.mobile.lastChanged({
                date: formatDate(props.updatedAt, { dateStyle: "medium", timeStyle: "short" }),
            }),
        );
    return parts.join(" ");
}
