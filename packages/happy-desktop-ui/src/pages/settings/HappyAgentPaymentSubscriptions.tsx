import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { Spinner } from "../../Spinner";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

interface SubscriptionAction {
    readonly kind: "enable" | "cancel" | "retry";
    readonly label: string;
    readonly title: string;
    readonly message: string;
    readonly loading: boolean;
    onConfirm(): void;
}

export interface HappyAgentPaymentSubscriptionRow {
    readonly id: string;
    readonly version: number;
    readonly kind: "phone" | "mail";
    readonly label: string;
    readonly price: string;
    readonly status: string;
    readonly detail: string;
    readonly notice?: string;
    readonly attention: boolean;
    readonly ended: boolean;
    readonly actions: readonly SubscriptionAction[];
}

export interface HappyAgentPaymentSubscriptionsProps {
    readonly loading: boolean;
    readonly disabled: boolean;
    readonly error?: string;
    readonly rows: readonly HappyAgentPaymentSubscriptionRow[];
}

/** The confirmation belongs to the version the reader opened. A changed
 * price or cancellation deadline closes it, even when the identity stays. */
interface Selection {
    readonly id: string;
    readonly version: number;
    readonly action: SubscriptionAction["kind"];
}

export function HappyAgentPaymentSubscriptions(props: HappyAgentPaymentSubscriptionsProps) {
    const [selection, select] = useState<Selection>();
    const selected = props.rows.find(
        (row) => row.id === selection?.id && row.version === selection.version,
    );
    const question = selected?.actions.find((action) => action.kind === selection?.action);
    const close = () => select(undefined);
    const current = props.rows.filter((row) => !row.ended);
    const past = props.rows.filter((row) => row.ended);
    const item = (row: HappyAgentPaymentSubscriptionRow) => (
        <Box
            className="happy-agent-payments__subscription"
            data-happy-desktop-ui="payment-subscription"
            key={row.id}
            role="group"
            aria-label={row.label}
        >
            <Box className="happy-agent-payments__service">
                {row.kind === "phone" ? (
                    <IconTile ionicon="call" tone="green" />
                ) : (
                    <IconTile ionicon="mail" tone="blue" />
                )}
                <Box className="happy-agent-payments__terms">
                    <Box className="happy-agent-payments__identity">
                        <strong>{row.label}</strong>
                        <span>{row.price}</span>
                    </Box>
                    <span
                        className="happy-agent-payments__status"
                        data-attention={row.attention || undefined}
                    >
                        {row.kind === "phone" ? "Phone" : "Mail"} · {row.status}
                    </span>
                    <span>{row.detail}</span>
                    {row.notice ? <span>{row.notice}</span> : null}
                </Box>
            </Box>
            {row.actions.length > 0 ? (
                <Box className="happy-agent-payments__actions">
                    {row.actions.map((action) => (
                        <Button
                            aria-label={`${action.label} for ${row.label}`}
                            disabled={props.disabled}
                            key={action.kind}
                            loading={action.loading}
                            onClick={() =>
                                select({ id: row.id, version: row.version, action: action.kind })
                            }
                            size="small"
                            variant={
                                action.kind === "cancel" && row.actions.length > 1
                                    ? "ghost"
                                    : "secondary"
                            }
                        >
                            {action.label}
                        </Button>
                    ))}
                </Box>
            ) : null}
        </Box>
    );
    return (
        <>
            <HappyAgentSettingsSection
                title="Subscriptions"
                description="Happy renews Phone and Mail each month from this server’s credit."
            >
                {props.error ? (
                    <Banner tone="warning" title="Check your subscriptions">
                        {props.error}
                    </Banner>
                ) : null}
                {props.loading ? (
                    <Box className="happy-agent-settings__pending" role="status">
                        <Spinner size={16} />
                        Reading subscriptions…
                    </Box>
                ) : current.length > 0 ? (
                    current.map(item)
                ) : !props.error ? (
                    <FormRow
                        control={null}
                        label="No current subscriptions"
                        description="Phone numbers and mailboxes you rent on this server will appear here."
                    />
                ) : null}
            </HappyAgentSettingsSection>
            {past.length > 0 ? (
                <HappyAgentSettingsSection title="Past subscriptions">
                    {past.map(item)}
                </HappyAgentSettingsSection>
            ) : null}
            {question && selected ? (
                <ModalOverlay onDismiss={close}>
                    <Modal
                        size="small"
                        title={question.title}
                        onClose={close}
                        footer={
                            <>
                                <Button onClick={close} variant="secondary">
                                    {question.kind === "cancel" ? "Keep subscription" : "Cancel"}
                                </Button>
                                <Button
                                    variant={question.kind === "cancel" ? "danger" : "primary"}
                                    disabled={props.disabled}
                                    onClick={() => {
                                        close();
                                        question.onConfirm();
                                    }}
                                >
                                    {question.label}
                                </Button>
                            </>
                        }
                    >
                        <Box className="happy-agent-payments__confirmation">
                            <strong>{selected.label}</strong>
                            <span>{question.message}</span>
                        </Box>
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}
