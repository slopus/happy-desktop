import { useCallback, useSyncExternalStore } from "react";
import {
    HAPPY_AGENT_TOP_UP_MAX,
    HAPPY_AGENT_TOP_UP_MIN,
    happyAgentMoneyExponent,
    happyAgentMoneyParse,
    happyAgentTopUpAmount,
    subscriptionChangeAllowed,
    type HappyAgentSubscription,
    type HappyAgentSubscriptionAction,
    type HappyAgentSubscriptionsSnapshot,
    type HappyAgentMoney,
    type HappyAgentPaymentMethod,
    type HappyAgentPaymentsEntry,
    type HappyAgentPaymentsSnapshot,
    type HappyAgentPaymentsStore,
    type HappyAgentPaymentsTarget,
} from "happy-desktop-state";
import {
    HappyAgentPaymentsSettings,
    type HappyAgentPaymentsLedgerRow,
    type HappyAgentPaymentSubscriptionRow,
    type HappyAgentPaymentSubscriptionsProps,
} from "happy-desktop-ui";

/** Top-up presets, in major units of the team's currency. */
export const PAYMENT_PRESETS = [10, 25, 50, 100];

const ENTRY_TITLES: Readonly<Record<HappyAgentPaymentsEntry["kind"], string>> = {
    top_up: "Top-up",
    charge: "Agent work",
    refund: "Refund",
    adjustment: "Adjustment",
    other: "Ledger entry",
};

const WHEN = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
});

function formatter(currency: string, whole = false): Intl.NumberFormat {
    return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: currency.toUpperCase(),
        ...(whole ? { maximumFractionDigits: 0 } : {}),
    });
}

/** An amount as the reader reads money, for example "$25.00". */
export function moneyText(money: HappyAgentMoney, whole = false): string {
    return formatter(money.currency, whole).format(
        money.minor / 10 ** happyAgentMoneyExponent(money.currency),
    );
}

function signedText(money: HappyAgentMoney): string {
    const text = moneyText({ ...money, minor: Math.abs(money.minor) });
    return money.minor < 0 ? `−${text}` : `+${text}`;
}

function symbolOf(currency: string): string {
    return (
        formatter(currency)
            .formatToParts(0)
            .find((part) => part.type === "currency")?.value ?? currency.toUpperCase()
    );
}

export function methodText(method: HappyAgentPaymentMethod): string {
    if (method.type === "link") return "Link";
    const brand = method.brand ? method.brand[0]!.toUpperCase() + method.brand.slice(1) : "Card";
    const ending = method.last4 ? ` ending ${method.last4}` : "";
    const expires =
        method.expMonth !== null && method.expYear !== null
            ? ` · expires ${String(method.expMonth).padStart(2, "0")}/${String(method.expYear % 100).padStart(2, "0")}`
            : "";
    return `${brand}${ending}${expires}`;
}

function actorText(entry: HappyAgentPaymentsEntry, names: ReadonlyMap<string, string | null>) {
    switch (entry.actor?.kind) {
        case "stripe":
            return "Stripe";
        case "operator":
            return "Operator";
        case "agent":
            return "An agent";
        case "user":
            return (entry.actor.id ? names.get(entry.actor.id) : null) ?? "A member";
        default:
            return undefined;
    }
}

function ledgerRow(
    entry: HappyAgentPaymentsEntry,
    names: ReadonlyMap<string, string | null>,
): HappyAgentPaymentsLedgerRow {
    const who = actorText(entry, names);
    const when = WHEN.format(new Date(entry.createdAt));
    return {
        id: entry.id,
        // A charge says what it paid for; the other kinds say what they are.
        title: entry.kind === "charge" && entry.memo ? entry.memo : ENTRY_TITLES[entry.kind],
        detail: who ? `${who} · ${when}` : when,
        amount: signedText(entry.amount),
        direction: entry.amount.minor < 0 ? "debit" : "credit",
        balanceAfter: `Balance ${moneyText(entry.balanceAfter)}`,
    };
}

const SUBSCRIPTION_DATE = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
});

function reasonText(reason: string | null): string | undefined {
    switch (reason) {
        case "insufficient_credit":
            return "Insufficient credit";
        case "spending_cap":
            return "Spending cap reached";
        case "price_changed":
            return "Price changed";
        case "unavailable":
            return "Service unavailable";
        case "canceled":
            return "Canceled";
        case "expired":
            return "Expired";
        case "released":
            return "Released";
        case "missing":
            return "No longer available";
        default:
            return undefined;
    }
}

function subscriptionStatus(row: HappyAgentSubscription): string {
    switch (row.status) {
        case "active":
            return "Auto-renewal on";
        case "non_renewing":
            return "Auto-renewal off";
        case "needs_consent":
            return row.reason === "price_changed" ? "Price approval needed" : "Approval needed";
        case "grace":
            return reasonText(row.reason) ?? "Payment overdue";
        case "ended":
            return ["Ended", reasonText(row.reason)].filter(Boolean).join(" · ");
    }
}

function subscriptionDates(row: HappyAgentSubscription): string {
    // Keep each local date and its time zone together when the row wraps.
    const when = (date: number) => SUBSCRIPTION_DATE.format(date).replaceAll(" ", "\u00a0");
    const dates = [`Paid through ${when(row.paidThrough)}`];
    if (row.endedAt !== null) dates.push(`Ended ${when(row.endedAt)}`);
    else if (row.status === "non_renewing") return `Paid through and ends ${when(row.paidThrough)}`;
    else {
        if (row.nextAttemptAt !== null) {
            if (row.status === "active" && row.nextAttemptAt === row.paidThrough)
                return `Paid through and renews ${when(row.paidThrough)}`;
            dates.push(
                `${row.graceEndsAt !== null ? "Next retry" : "Renews"} ${when(row.nextAttemptAt)}`,
            );
        }
        if (row.graceEndsAt !== null) dates.push(`Recover by ${when(row.graceEndsAt)}`);
    }
    return dates.join(" · ");
}

function subscriptionActions(
    row: HappyAgentSubscription,
    state: HappyAgentSubscriptionsSnapshot,
    store: HappyAgentPaymentsStore,
): HappyAgentPaymentSubscriptionRow["actions"] {
    const actions: HappyAgentPaymentSubscriptionRow["actions"][number][] = [];
    const grace = row.graceEndsAt !== null;
    const change = (action: HappyAgentSubscriptionAction) => ({
        kind: action,
        loading: state.pending?.row.id === row.id && state.pending.action === action,
        onConfirm: () => store.subscriptionChange({ row, action }),
    });
    if (row.price && subscriptionChangeAllowed({ row, action: "enable" })) {
        const price = moneyText(row.price);
        const approval = row.status === "needs_consent";
        actions.push({
            ...change("enable"),
            label: approval ? "Approve renewal" : "Turn on auto-renewal",
            title: approval ? "Approve monthly renewal?" : "Turn on auto-renewal?",
            message: `Happy will deduct ${price} per month from this server’s Happy credits for base rent until you cancel in Billing. Usage costs are separate. ${grace ? "You may be charged immediately." : `The next renewal is ${SUBSCRIPTION_DATE.format(row.nextAttemptAt ?? row.paidThrough)}.`}`,
        });
    }
    if (subscriptionChangeAllowed({ row, action: "retry" })) {
        const amount = row.authorizedPrice ? ` for ${moneyText(row.authorizedPrice)}` : "";
        actions.push({
            ...change("retry"),
            label: "Retry payment",
            title: "Retry renewal?",
            message: `Happy will schedule another renewal attempt${amount} using this server’s Happy credits. Your subscription updates when payment succeeds.`,
        });
    }
    if (subscriptionChangeAllowed({ row, action: "cancel" })) {
        const loss =
            row.kind === "phone"
                ? "You may permanently lose this phone number."
                : "You may permanently lose this inbox and its email.";
        actions.push({
            ...change("cancel"),
            label: grace ? "Cancel now" : "Cancel renewal",
            title: grace ? "End service immediately?" : "Cancel automatic renewal?",
            message: `${grace ? "Your paid period has ended. Canceling stops service immediately." : `Happy won’t renew this subscription. Service ends ${SUBSCRIPTION_DATE.format(row.paidThrough)}.`} ${loss}`,
        });
    }
    return actions;
}

function subscriptionsProject(
    state: HappyAgentSubscriptionsSnapshot,
    store: HappyAgentPaymentsStore,
    offline: boolean,
): HappyAgentPaymentSubscriptionsProps {
    return {
        loading: state.status === "loading" && !offline,
        disabled: offline || state.status !== "ready" || state.pending !== undefined,
        error: offline
            ? "You’re offline. Changes will be available when you reconnect."
            : (state.actionError ??
              (state.status === "stale"
                  ? "Happy couldn’t read the latest subscriptions. Changes are paused until it reconnects."
                  : undefined)),
        rows: state.rows.map((row) => {
            const ended = row.status === "ended" || row.endedAt !== null;
            const previous = row.authorizedPrice ? moneyText(row.authorizedPrice) : null;
            const price = row.price ? moneyText(row.price) : null;
            return {
                id: row.id,
                version: row.version,
                kind: row.kind,
                label: row.label,
                price:
                    ended && previous
                        ? `${previous}/month`
                        : price
                          ? `${price}/month${row.status === "needs_consent" && previous && previous !== price ? ` (was ${previous})` : ""}`
                          : "Price unavailable",
                status: subscriptionStatus(row),
                detail: subscriptionDates(row),
                notice: row.notice ?? undefined,
                attention: row.status === "grace" || row.status === "needs_consent",
                ended,
                actions: subscriptionActions(row, state, store),
            };
        }),
    };
}

/** Keep one store subscription as focus and the rows change. A Stripe return
 * also synchronizes the card, but subscriptions can exist without Stripe. */
export function useBillingSnapshot(store: HappyAgentPaymentsStore, open: boolean) {
    const subscribe = useCallback(
        (listener: () => void) => {
            const release = store.billingSubscribe(listener);
            window.addEventListener("focus", store.billingFocus);
            return () => {
                window.removeEventListener("focus", store.billingFocus);
                release();
            };
        },
        [store],
    );
    return useSyncExternalStore(open ? subscribe : store.subscribe, store.get, store.get);
}

/** Settings › Billing on Happy Cloud, composed from its store. */
export function AppPaymentsSettings(props: {
    readonly snapshot: HappyAgentPaymentsSnapshot;
    readonly offline: boolean;
    readonly store: HappyAgentPaymentsStore;
    /** Where Stripe's pages open: the system browser on a desktop, this tab on the web. */
    readonly target: HappyAgentPaymentsTarget;
}) {
    const { snapshot, store } = props;
    const account = snapshot.account;
    const currency = account?.currency ?? "usd";
    const unit = 10 ** happyAgentMoneyExponent(currency);
    const target = props.target;
    const amount = happyAgentTopUpAmount(snapshot);
    const bounds = `From ${moneyText({ minor: HAPPY_AGENT_TOP_UP_MIN, currency }, true)} to ${moneyText({ minor: HAPPY_AGENT_TOP_UP_MAX, currency }, true)}`;
    const topUpInvalid =
        snapshot.topUp.preset === "custom" &&
        snapshot.topUp.custom.trim() !== "" &&
        (amount === undefined || amount < HAPPY_AGENT_TOP_UP_MIN || amount > HAPPY_AGENT_TOP_UP_MAX)
            ? bounds
            : snapshot.topUp.preset === "custom" && amount === undefined
              ? ""
              : undefined;
    const cap = account?.cap ?? null;
    const capServer = cap ? String(cap.limit.minor / unit) : "";
    const capDraft = snapshot.capDraft ?? capServer;
    const capInvalid =
        capDraft.trim() !== "" && happyAgentMoneyParse(capDraft, currency) === undefined
            ? "An amount, or empty for no cap"
            : undefined;
    const spent = account ? moneyText(account.spentThisPeriod) : "";
    const pendingTotal = (account?.pendingTopUps ?? []).reduce(
        (sum, topUp) => sum + topUp.amount.minor,
        0,
    );
    const held = account?.held.minor ?? 0;
    return (
        <HappyAgentPaymentsSettings
            subscriptionsOnly={!snapshot.available && !!snapshot.subscriptions}
            subscriptions={
                snapshot.subscriptions
                    ? subscriptionsProject(snapshot.subscriptions, store, props.offline)
                    : undefined
            }
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            {...(snapshot.actionError ? { actionError: snapshot.actionError.message } : {})}
            balance={account ? moneyText(account.balance) : ""}
            balanceDetail={
                !account
                    ? ""
                    : account.balance.minor === 0 && held === 0
                      ? "No credit yet"
                      : held > 0
                        ? `${moneyText(account.available)} available · ${moneyText(account.held)} held for work under way`
                        : `${moneyText(account.available)} available`
            }
            cap={{
                summary: cap
                    ? `${spent} of ${moneyText(cap.limit)} spent this month`
                    : `${spent} spent this month`,
                ...(cap
                    ? {
                          used:
                              (account!.spentThisPeriod.minor + held) /
                              Math.max(1, cap.limit.minor),
                      }
                    : {}),
                draft: capDraft,
                changed: capDraft.trim() !== capServer,
                saving: snapshot.capSaving,
                ...(capInvalid ? { invalid: capInvalid } : {}),
            }}
            ledger={snapshot.ledger.entries.map((entry) => ledgerRow(entry, snapshot.names))}
            ledgerMore={
                snapshot.ledger.loadingMore
                    ? "loading"
                    : snapshot.ledger.nextCursor
                      ? "available"
                      : "none"
            }
            loading={snapshot.loading}
            {...(account?.paymentMethod ? { method: methodText(account.paymentMethod) } : {})}
            onCapDraftChange={store.capDraftUpdate}
            onCapSave={store.capSave}
            onLedgerMore={store.ledgerMore}
            onMethodSetup={() => store.methodSetup(target)}
            onPortalOpen={() => store.portalOpen(target)}
            onTopUp={() => store.topUpSubmit(target)}
            onTopUpCustomChange={store.topUpCustomUpdate}
            onTopUpSelect={(value) =>
                value === "custom"
                    ? store.topUpCustomSelect()
                    : store.topUpPresetSelect(Number(value))
            }
            {...(pendingTotal > 0
                ? {
                      pending: `${moneyText({ minor: pendingTotal, currency })} on its way from Stripe`,
                  }
                : {})}
            // Stripe's portal opens for any team, but before a card, a payment or a
            // ledger entry it has nothing to show.
            portal={
                account?.paymentMethod !== null && account?.paymentMethod !== undefined
                    ? true
                    : snapshot.ledger.entries.length > 0 || pendingTotal > 0
            }
            {...(snapshot.redirecting ? { redirecting: snapshot.redirecting } : {})}
            testMode={account?.mode === "test"}
            topUp={{
                presets: PAYMENT_PRESETS.map((major) => ({
                    value: String(major * unit),
                    label: moneyText({ minor: major * unit, currency }, true),
                })),
                selected:
                    snapshot.topUp.preset === "custom" ? "custom" : String(snapshot.topUp.preset),
                custom: snapshot.topUp.custom,
                symbol: symbolOf(currency),
                ...(topUpInvalid !== undefined ? { invalid: topUpInvalid } : {}),
            }}
        />
    );
}
