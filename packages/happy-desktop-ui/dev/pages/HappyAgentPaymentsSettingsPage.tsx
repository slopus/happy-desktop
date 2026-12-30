import type { HappyAgentPaymentPlanProps } from "../../src/pages/settings/HappyAgentPaymentPlan";
import type {
    HappyAgentPaymentSubscriptionsProps,
    HappyAgentPaymentSubscriptionRow,
} from "../../src/pages/settings/HappyAgentPaymentSubscriptions";
import {
    HappyAgentPaymentsSettings,
    type HappyAgentPaymentsSettingsProps,
} from "../../src/pages/settings/HappyAgentPaymentsSettings";
import { HappyAgentSettingsShell } from "../../src/pages/settings/HappyAgentSettingsShell";
import { ThemeScope, type ThemeMode } from "../../src/ThemeScope";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-348";
const noop = () => undefined;

const presets = [
    { value: "1000", label: "$10" },
    { value: "2500", label: "$25" },
    { value: "5000", label: "$50" },
    { value: "10000", label: "$100" },
];

const handlers = {
    onTopUpSelect: noop,
    onTopUpCustomChange: noop,
    onTopUp: noop,
    onMethodSetup: noop,
    onPortalOpen: noop,
    onCapDraftChange: noop,
    onCapSave: noop,
    onLedgerMore: noop,
};

const renewing = {
    id: "phone",
    version: 1,
    kind: "phone",
    label: "+14155550100",
    price: "$2.50/month",
    status: "Auto-renewal on",
    detail: "Paid through and renews Dec 23, 2026, 4:30 AM PST",
    attention: false,
    ended: false,
    actions: [
        {
            kind: "cancel",
            label: "Cancel renewal",
            title: "Cancel automatic renewal?",
            message:
                "Service ends Dec 23, 2026, 4:30 AM PST. You may permanently lose this phone number.",
            loading: false,
            onConfirm: noop,
        },
    ],
} satisfies HappyAgentPaymentSubscriptionRow;

const subscriptions = {
    loading: false,
    disabled: false,
    rows: [
        renewing,
        {
            ...renewing,
            id: "ending",
            kind: "mail",
            label: "orders@example.org",
            price: "$1.50/month",
            status: "Auto-renewal off",
            detail: "Paid through and ends Dec 28, 2026, 8:00 AM PST",
            actions: [
                {
                    kind: "enable",
                    label: "Turn on auto-renewal",
                    title: "Turn on auto-renewal?",
                    message:
                        "Happy will deduct $1.50 per month from this server’s Happy credits for base rent until you cancel in Billing. Usage costs are separate.",
                    loading: false,
                    onConfirm: noop,
                },
            ],
        },
        {
            ...renewing,
            id: "grace",
            label: "+14155550101",
            status: "Insufficient credit",
            detail: "Paid through Dec 16, 2026 · Recover by Dec 19, 2026, 2:00 AM PST",
            notice: "Add credit to keep this number. Happy will retry automatically.",
            attention: true,
            actions: [
                {
                    kind: "retry",
                    label: "Retry payment",
                    title: "Retry renewal?",
                    message:
                        "Happy will schedule another renewal attempt for $2.50 using this server’s Happy credits.",
                    loading: false,
                    onConfirm: noop,
                },
                {
                    kind: "cancel",
                    label: "Cancel now",
                    title: "End service immediately?",
                    message:
                        "Canceling stops service immediately. You may permanently lose this number.",
                    loading: false,
                    onConfirm: noop,
                },
            ],
        },
        {
            ...renewing,
            id: "consent",
            kind: "mail",
            label: "dispatch@example.org",
            status: "Price approval needed",
            price: "$1.50/month (was $1.25)",
            detail: "Paid through Dec 16, 2026 · Recover by Dec 19, 2026, 8:00 AM PST",
            attention: true,
            actions: [
                {
                    kind: "enable",
                    label: "Approve renewal",
                    title: "Approve monthly renewal?",
                    message:
                        "Happy will deduct $1.50 per month from this server’s Happy credits for base rent until you cancel in Billing. You may be charged immediately.",
                    loading: false,
                    onConfirm: noop,
                },
            ],
        },
        {
            ...renewing,
            id: "past",
            kind: "mail",
            label: "archive@example.org",
            price: "$1.50/month",
            status: "Ended · Insufficient credit",
            detail: "Paid through Dec 10, 2026 · Ended Dec 13, 2026",
            ended: true,
            actions: [],
        },
    ],
} satisfies HappyAgentPaymentSubscriptionsProps;

const planOffer = {
    credits: "$20 of credits every month",
    price: "$20/month",
    expiry: "Each month’s credits last 2 months.",
    attention: false,
    disabled: false,
    subscribe: { loading: false, onSelect: noop },
} satisfies HappyAgentPaymentPlanProps;

const planActive = {
    credits: planOffer.credits,
    price: planOffer.price,
    expiry: planOffer.expiry,
    status: "Auto-renewal on",
    detail: "Next payment Jan\u00a030,\u00a02027",
    attention: false,
    disabled: false,
    renewal: {
        kind: "off",
        message: "Stripe won’t charge for this plan again. It ends Jan\u00a030,\u00a02027.",
        loading: false,
        onConfirm: noop,
    },
} satisfies HappyAgentPaymentPlanProps;

const funded: HappyAgentPaymentsSettingsProps = {
    ...handlers,
    loading: false,
    testMode: true,
    balance: "$48.80",
    balanceDetail: "$45.30 available · $3.50 held for work under way",
    pending: "$25.00 on its way from Stripe",
    method: "Visa ending 4242 · expires 04/30",
    portal: true,
    topUp: { presets, selected: "2500", custom: "", symbol: "$" },
    cap: {
        summary: "$162.40 of $200.00 spent this month",
        used: 0.812,
        draft: "200",
        changed: false,
        saving: false,
    },
    ledger: [
        {
            id: "e1",
            title: "Agent work",
            detail: "Chief of Staff · Nov 12, 14:02",
            amount: "−$1.20",
            direction: "debit",
            balanceAfter: "Balance $48.80",
        },
        {
            id: "e2",
            title: "Top-up",
            detail: "Olga Petrova · Nov 12, 09:41",
            amount: "+$25.00",
            direction: "credit",
            balanceAfter: "Balance $50.00",
        },
        {
            id: "e3",
            title: "Refund",
            detail: "Stripe · Nov 10, 18:15",
            amount: "−$5.00",
            direction: "debit",
            balanceAfter: "Balance $25.00",
        },
        {
            id: "e4",
            title: "Adjustment",
            detail: "Operator · Nov 9, 11:00",
            amount: "+$30.00",
            direction: "credit",
            balanceAfter: "Balance $30.00",
        },
    ],
    ledgerMore: "available",
};

const cases: readonly {
    readonly id: string;
    readonly label: string;
    readonly props: HappyAgentPaymentsSettingsProps;
}[] = [
    { id: "funded", label: "Card and credit, test mode", props: funded },
    {
        id: "subscriptions",
        label: "Renewing, ending, in grace, awaiting consent and past",
        props: { ...funded, testMode: false, subscriptions },
    },
    {
        id: "subscription-pending",
        label: "Canceling a renewal without Stripe",
        props: {
            ...funded,
            subscriptionsOnly: true,
            subscriptions: {
                disabled: true,
                loading: false,
                rows: [
                    {
                        ...renewing,
                        actions: renewing.actions.map((action) => ({ ...action, loading: true })),
                    },
                ],
            },
        },
    },
    {
        id: "subscription-offline",
        label: "Offline, last known details",
        props: {
            ...funded,
            subscriptionsOnly: true,
            subscriptions: {
                ...subscriptions,
                disabled: true,
                error: "You’re offline. Changes will be available when you reconnect.",
            },
        },
    },
    {
        id: "new",
        label: "Nothing on file yet",
        props: {
            ...handlers,
            loading: false,
            testMode: false,
            balance: "$0.00",
            balanceDetail: "No credit yet",
            subscriptions: { loading: false, disabled: false, rows: [] },
            portal: false,
            topUp: {
                presets,
                selected: "custom",
                custom: "2",
                symbol: "$",
                invalid: "From $5 to $1,000",
            },
            cap: { summary: "$0.00 spent this month", draft: "", changed: false, saving: false },
            ledger: [],
            ledgerMore: "none",
        },
    },
    {
        id: "capped",
        label: "Cap reached, sending to Stripe",
        props: {
            ...funded,
            testMode: false,
            pending: undefined,
            redirecting: "topUp",
            subscriptions: { loading: true, disabled: true, rows: [] },
            cap: {
                summary: "$200.00 of $200.00 spent this month",
                used: 1,
                draft: "250",
                changed: true,
                saving: false,
            },
            actionError: "Stripe didn't answer. Try again in a moment.",
        },
    },
    {
        id: "plan-offer",
        label: "Monthly credits on offer",
        props: { ...funded, testMode: false, pending: undefined, plan: planOffer },
    },
    {
        id: "plan-active",
        label: "Monthly credits, renewing",
        props: { ...funded, testMode: false, pending: undefined, plan: planActive },
    },
    {
        id: "plan-canceling",
        label: "Monthly credits, renewal off",
        props: {
            ...funded,
            testMode: false,
            pending: undefined,
            plan: {
                ...planActive,
                status: "Auto-renewal off",
                detail: "Ends Jan\u00a030,\u00a02027",
                renewal: {
                    kind: "on",
                    message:
                        "Stripe will charge $20 on Jan\u00a030,\u00a02027 and every month after, until renewal is turned off here.",
                    loading: false,
                    onConfirm: noop,
                },
            },
        },
    },
    {
        id: "plan-past-due",
        label: "Monthly credits, payment overdue",
        props: {
            ...funded,
            testMode: false,
            pending: undefined,
            plan: {
                ...planActive,
                status: "Payment overdue",
                detail: "The last payment didn’t go through. Update the payment method to keep the plan.",
                attention: true,
                method: { loading: false, onSelect: noop },
            },
        },
    },
    {
        id: "loading",
        label: "Reading",
        props: { ...funded, loading: true },
    },
];

export function HappyAgentPaymentsSettingsPage() {
    const modes: readonly ThemeMode[] = ["light", "dark"];
    return (
        <ComponentPage
            contract="Props only"
            number={componentNumber}
            summary="Settings › Billing on Happy Cloud: the team's credit, the monthly credit plan, Phone and Mail subscriptions, the optional card on file, a monthly spending cap, the ledger, and Stripe's billing portal."
            title="Billing settings"
        >
            {modes.flatMap((mode) =>
                cases.map((entry, index) => (
                    <FullScreenSpecimen
                        detail={`${mode} · 1100 × 1100`}
                        key={`${mode}-${entry.id}`}
                        label={`${entry.label} · ${mode}`}
                        number={String(index + 1).padStart(2, "0")}
                        screen={`${mode}-${entry.id}-1100x1100`}
                        window={{ width: 1100, height: 1100 }}
                    >
                        <ThemeScope mode={mode}>
                            <HappyAgentSettingsShell
                                activeCategoryId="payments"
                                categories={[
                                    {
                                        icon: "settings",
                                        id: "general",
                                        label: "General",
                                        tone: "gray",
                                    },
                                    {
                                        group: "Server",
                                        icon: "users",
                                        id: "members",
                                        label: "Members",
                                        tone: "orange",
                                    },
                                    {
                                        group: "Admin",
                                        icon: "zap",
                                        id: "payments",
                                        label: "Billing",
                                        tone: "green",
                                    },
                                ]}
                                description={
                                    entry.props.subscriptionsOnly
                                        ? "Phone and Mail subscriptions"
                                        : entry.props.subscriptions
                                          ? "Credit, subscriptions and spending"
                                          : "Credit, an optional card on file and what agents spend"
                                }
                                onCategorySelect={noop}
                                onClose={noop}
                                title="Billing"
                            >
                                <HappyAgentPaymentsSettings {...entry.props} />
                            </HappyAgentSettingsShell>
                        </ThemeScope>
                    </FullScreenSpecimen>
                )),
            )}
        </ComponentPage>
    );
}
