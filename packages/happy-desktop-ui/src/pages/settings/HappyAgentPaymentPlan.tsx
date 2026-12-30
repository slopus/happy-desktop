import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { IconTile } from "../../IconTile";
import { Modal } from "../../Modal";
import { ModalOverlay } from "../../ModalOverlay";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

export interface HappyAgentPaymentPlanProps {
    /** What a month adds, for example "$20 of credits every month". */
    readonly credits: string;
    /** For example "$20/month"; absent when the server no longer gives one. */
    readonly price?: string;
    /** Where the plan stands and its next date, for example "Active"; absent before a first one. */
    readonly status?: string;
    /** For example "Next payment Jan 30, 2027". */
    readonly detail?: string;
    /** How long credits last; absent when they do not expire. */
    readonly expiry?: string;
    /** The last payment did not go through. */
    readonly attention: boolean;
    /** Something else is under way, so nothing here can be pressed. */
    readonly disabled: boolean;
    /** Opens Stripe's page to subscribe; absent while a subscription runs. */
    readonly subscribe?: { readonly loading: boolean; onSelect(): void };
    /** Replaces the payment method a payment failed on. */
    readonly method?: { readonly loading: boolean; onSelect(): void };
    /** Turns renewal off or back on, once confirmed. */
    readonly renewal?: {
        readonly kind: "off" | "on";
        /** What the change means for payments and dates. */
        readonly message: string;
        readonly loading: boolean;
        onConfirm(): void;
    };
}

/** The monthly credit plan's section of Billing: the offer, or this server's subscription to it. */
export function HappyAgentPaymentPlan(props: HappyAgentPaymentPlanProps) {
    const words = t().settingsAccess.creditPlan;
    // A change the server made meanwhile closes a question that no longer fits.
    const [asked, ask] = useState<"off" | "on">();
    const renewal = props.renewal;
    const question = renewal !== undefined && renewal.kind === asked ? renewal : undefined;
    const close = () => ask(undefined);
    const renewalLabel = renewal?.kind === "off" ? words.turnOff : words.turnOn;
    return (
        <>
            <HappyAgentSettingsSection description={words.description} title={words.title}>
                <Box
                    aria-label={props.credits}
                    className="happy-agent-payments__subscription"
                    data-happy-desktop-ui="payment-plan"
                    role="group"
                >
                    <Box className="happy-agent-payments__service">
                        <IconTile icon="zap" tone="green" />
                        <Box className="happy-agent-payments__terms">
                            <Box className="happy-agent-payments__identity">
                                <strong>{props.credits}</strong>
                                {props.price ? <span>{props.price}</span> : null}
                            </Box>
                            {props.status ? (
                                <span
                                    className="happy-agent-payments__status"
                                    data-attention={props.attention || undefined}
                                >
                                    {props.status}
                                </span>
                            ) : null}
                            {props.detail ? <span>{props.detail}</span> : null}
                            {props.expiry ? <span>{props.expiry}</span> : null}
                        </Box>
                    </Box>
                    <Box className="happy-agent-payments__actions">
                        {props.subscribe ? (
                            <Button
                                className="happy-agent-payments__act"
                                disabled={props.disabled}
                                loading={props.subscribe.loading}
                                onClick={props.subscribe.onSelect}
                                size="small"
                                variant="primary"
                            >
                                {words.subscribe}
                            </Button>
                        ) : null}
                        {props.method ? (
                            <Button
                                disabled={props.disabled}
                                loading={props.method.loading}
                                onClick={props.method.onSelect}
                                size="small"
                                variant="secondary"
                            >
                                {words.updateMethod}
                            </Button>
                        ) : null}
                        {renewal ? (
                            <Button
                                disabled={props.disabled}
                                loading={renewal.loading}
                                onClick={() => ask(renewal.kind)}
                                size="small"
                                variant={props.method ? "ghost" : "secondary"}
                            >
                                {renewalLabel}
                            </Button>
                        ) : null}
                    </Box>
                </Box>
            </HappyAgentSettingsSection>
            {question ? (
                <ModalOverlay onDismiss={close}>
                    <Modal
                        footer={
                            <>
                                <Button onClick={close} variant="secondary">
                                    {t().common.action.cancel}
                                </Button>
                                <Button
                                    disabled={props.disabled}
                                    onClick={() => {
                                        close();
                                        question.onConfirm();
                                    }}
                                    variant="primary"
                                >
                                    {renewalLabel}
                                </Button>
                            </>
                        }
                        onClose={close}
                        size="small"
                        title={question.kind === "off" ? words.turnOffTitle : words.turnOnTitle}
                    >
                        <Box className="happy-agent-payments__confirmation">
                            <span>{question.message}</span>
                            <span>{words.creditsKept}</span>
                            {props.expiry ? <span>{props.expiry}</span> : null}
                        </Box>
                    </Modal>
                </ModalOverlay>
            ) : null}
        </>
    );
}
