import { t } from "happy-desktop-i18n";
import { useState } from "react";
import { Banner } from "../../Banner";
import { Box } from "../../Box";
import { Button } from "../../Button";
import { FormRow } from "../../FormRow";
import { SegmentedControl } from "../../SegmentedControl";
import { Spinner } from "../../Spinner";
import { TextField } from "../../TextField";
import { HappyAgentPaymentPlan, type HappyAgentPaymentPlanProps } from "./HappyAgentPaymentPlan";
import {
    HappyAgentPaymentSubscriptions,
    type HappyAgentPaymentSubscriptionsProps,
} from "./HappyAgentPaymentSubscriptions";
import { HappyAgentSettingsSection } from "./HappyAgentSettingsShell";

/** One line of the credit ledger, already worded. */
export interface HappyAgentPaymentsLedgerRow {
    readonly id: string;
    /** What it was, for example "Top-up" or the memo of a charge. */
    readonly title: string;
    /** Who and when, for example "Olga Petrova · Nov 12". */
    readonly detail: string;
    /** Signed, for example "+$25.00" or "−$1.20". */
    readonly amount: string;
    readonly direction: "credit" | "debit";
    /** For example "Balance $48.80". */
    readonly balanceAfter: string;
}

export interface HappyAgentPaymentsSettingsProps {
    readonly loading: boolean;
    /** The monthly credit plan; absent where the server has none to show. */
    readonly plan?: HappyAgentPaymentPlanProps;
    readonly subscriptions?: HappyAgentPaymentSubscriptionsProps;
    readonly subscriptionsOnly?: boolean;
    readonly error?: string;
    /** Why the last action did not go through. */
    readonly actionError?: string;
    /** Stripe is in test mode: no real money moves. */
    readonly testMode: boolean;
    /** The balance, for example "$48.80". */
    readonly balance: string;
    /** Under the balance, for example "$45.30 available · $3.50 held for work under way". */
    readonly balanceDetail: string;
    /** Paid at Stripe and not in the balance yet, for example "$25.00 on its way". */
    readonly pending?: string;
    /** The card on file, for example "Visa ending 4242 · expires 04/30"; absent with none. */
    readonly method?: string;
    /** Whether Stripe has a billing portal for the team yet; it has none before a first card or payment. */
    readonly portal: boolean;
    readonly topUp: {
        /** Preset amounts by value, with their labels. */
        readonly presets: readonly { readonly value: string; readonly label: string }[];
        /** The preset picked, or `custom`. */
        readonly selected: string;
        /** The typed amount while `custom` is picked. */
        readonly custom: string;
        /** The currency's symbol before the typed amount. */
        readonly symbol: string;
        /** Why the typed amount cannot be paid, for example "From $5 to $1,000". */
        readonly invalid?: string;
    };
    readonly cap: {
        /** For example "$12.00 of $200.00 this month", or "$12.00 this month". */
        readonly summary: string;
        /** How much of the cap is spent, 0 to 1; absent with no cap. */
        readonly used?: number;
        /** The typed cap in major units; empty removes it. */
        readonly draft: string;
        readonly changed: boolean;
        readonly saving: boolean;
        readonly invalid?: string;
    };
    readonly ledger: readonly HappyAgentPaymentsLedgerRow[];
    readonly ledgerMore: "none" | "available" | "loading";
    /** Which Stripe page the reader is being sent to. */
    readonly redirecting?: "setup" | "topUp" | "plan" | "portal";
    onTopUpSelect(value: string): void;
    onTopUpCustomChange(value: string): void;
    onTopUp(): void;
    onMethodSetup(): void;
    onPortalOpen(): void;
    onCapDraftChange(value: string): void;
    onCapSave(): void;
    onLedgerMore(): void;
}

/**
 * C-348 HappyAgentPaymentsSettings — Billing, a Happy Cloud team's credit and
 * adding to it, once or with a monthly plan, the optional card it pays with, a monthly spending cap, what
 * was spent and added, and Stripe's billing portal. Stripe hosts payments and card entry. Happy manages
 * subscription renewals directly from the credit balance.
 */
export function HappyAgentPaymentsSettings(props: HappyAgentPaymentsSettingsProps) {
    const [openedOn] = useState(props.topUp.selected);
    const words = t().settingsAccess.payments;
    if (props.loading)
        return (
            <HappyAgentSettingsSection rows="cards">
                <Box className="happy-agent-settings__pending">
                    <Spinner size={16} />
                    <span>{words.reading}</span>
                </Box>
            </HappyAgentSettingsSection>
        );
    const subscriptions = props.subscriptions ? (
        <HappyAgentPaymentSubscriptions {...props.subscriptions} />
    ) : null;
    if (props.subscriptionsOnly) return subscriptions;
    const busy = props.redirecting !== undefined;
    const topUp = props.topUp;
    return (
        <>
            {props.error || props.actionError || props.testMode ? (
                <Box className="happy-agent-settings__notices">
                    {props.testMode ? (
                        <Banner tone="info" title={words.testModeTitle}>
                            {words.testModeBody}
                        </Banner>
                    ) : null}
                    {props.error ? (
                        <Banner tone="danger" title={words.outOfDate}>
                            {props.error}
                        </Banner>
                    ) : null}
                    {props.actionError ? (
                        <Banner tone="danger" title={t().common.state.failed}>
                            {props.actionError}
                        </Banner>
                    ) : null}
                </Box>
            ) : null}
            <HappyAgentSettingsSection title={words.credit}>
                <Box
                    className="happy-agent-payments__balance"
                    data-happy-desktop-ui="happy-agent-payments-balance"
                >
                    <span className="happy-agent-payments__balance-value">{props.balance}</span>
                    <span className="happy-agent-payments__balance-detail">
                        {props.balanceDetail}
                    </span>
                    {props.pending ? (
                        <span className="happy-agent-payments__pending">
                            <Spinner size={12} />
                            {props.pending}
                        </span>
                    ) : null}
                </Box>
                <FormRow
                    control={
                        <Box className="happy-agent-payments__top-up">
                            <SegmentedControl
                                aria-label={words.amount}
                                onChange={props.onTopUpSelect}
                                segments={[
                                    ...topUp.presets,
                                    { value: "custom", label: words.other },
                                ]}
                                size="small"
                                value={topUp.selected}
                            />
                            {topUp.selected === "custom" ? (
                                <TextField
                                    aria-label={words.amount}
                                    // Choosing another amount leads on to typing it.
                                    autoFocus={openedOn !== "custom"}
                                    className="happy-agent-payments__amount"
                                    leadingText={topUp.symbol}
                                    onSubmit={props.onTopUp}
                                    onValueChange={props.onTopUpCustomChange}
                                    placeholder="0"
                                    size="small"
                                    value={topUp.custom}
                                    {...(topUp.invalid ? { error: topUp.invalid } : {})}
                                />
                            ) : null}
                            <Button
                                className="happy-agent-payments__act"
                                disabled={busy || topUp.invalid !== undefined}
                                loading={props.redirecting === "topUp"}
                                onClick={props.onTopUp}
                                size="small"
                                variant="primary"
                            >
                                {words.addCredit}
                            </Button>
                        </Box>
                    }
                    description={words.addCreditDescription}
                    label={words.addCredit}
                    layout="stacked"
                    setting="add-credit"
                />
            </HappyAgentSettingsSection>
            {props.plan ? <HappyAgentPaymentPlan {...props.plan} /> : null}
            {subscriptions}
            <HappyAgentSettingsSection title={words.paymentMethod}>
                <FormRow
                    control={
                        <Button
                            className="happy-agent-payments__act"
                            disabled={busy}
                            loading={props.redirecting === "setup"}
                            onClick={props.onMethodSetup}
                            size="small"
                            variant={props.method ? "secondary" : "primary"}
                        >
                            {props.method ? words.replace : words.addCard}
                        </Button>
                    }
                    description={props.method ? words.methodCharged : words.methodOptional}
                    label={props.method ?? words.methodNone}
                    setting="payment-method"
                />
                {props.portal ? (
                    <FormRow
                        control={
                            <Button
                                disabled={busy}
                                loading={props.redirecting === "portal"}
                                onClick={props.onPortalOpen}
                                size="small"
                                variant="secondary"
                            >
                                {words.openStripe}
                            </Button>
                        }
                        description={words.historyDescription}
                        label={words.history}
                        setting="payment-history"
                    />
                ) : null}
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection description={words.capDescription} title={words.capTitle}>
                <FormRow
                    control={
                        <Box className="happy-agent-payments__cap">
                            <TextField
                                aria-label={words.capAria}
                                className="happy-agent-payments__amount"
                                disabled={props.cap.saving}
                                leadingText={topUp.symbol}
                                onSubmit={props.onCapSave}
                                onValueChange={props.onCapDraftChange}
                                placeholder={words.noCap}
                                size="small"
                                value={props.cap.draft}
                                {...(props.cap.invalid ? { error: props.cap.invalid } : {})}
                            />
                            <Button
                                disabled={!props.cap.changed || props.cap.invalid !== undefined}
                                loading={props.cap.saving}
                                onClick={props.onCapSave}
                                size="small"
                                variant="secondary"
                            >
                                {t().common.action.save}
                            </Button>
                        </Box>
                    }
                    description={props.cap.summary}
                    label={words.cap}
                    setting="spending-cap"
                />
                {props.cap.used === undefined ? null : (
                    <Box
                        aria-hidden="true"
                        className="happy-agent-payments__meter"
                        data-full={props.cap.used >= 1 ? "true" : undefined}
                    >
                        <span
                            className="happy-agent-payments__meter-fill"
                            style={{ transform: `scaleX(${Math.min(1, props.cap.used)})` }}
                        />
                    </Box>
                )}
            </HappyAgentSettingsSection>
            <HappyAgentSettingsSection title={words.activity}>
                {props.ledger.length === 0 ? (
                    <FormRow
                        control={null}
                        description={words.activityEmptyDescription}
                        label={words.activityEmpty}
                    />
                ) : (
                    props.ledger.map((row) => (
                        <FormRow
                            control={
                                <span className="happy-agent-payments__entry-amount">
                                    <span data-direction={row.direction}>{row.amount}</span>
                                    <span className="happy-agent-payments__entry-balance">
                                        {row.balanceAfter}
                                    </span>
                                </span>
                            }
                            description={row.detail}
                            key={row.id}
                            label={row.title}
                        />
                    ))
                )}
                {props.ledgerMore === "none" ? null : (
                    <Box className="happy-agent-payments__more">
                        <Button
                            loading={props.ledgerMore === "loading"}
                            onClick={props.onLedgerMore}
                            size="small"
                            variant="ghost"
                        >
                            {words.showOlder}
                        </Button>
                    </Box>
                )}
            </HappyAgentSettingsSection>
        </>
    );
}
