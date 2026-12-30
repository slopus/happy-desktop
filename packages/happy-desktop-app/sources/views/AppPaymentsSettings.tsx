import { formatDate, numberFormat, t } from "happy-desktop-i18n";
import { useCallback, useSyncExternalStore } from "react";
import {
    creditPlanOffered,
    creditPlanRenewable,
    HAPPY_AGENT_TOP_UP_MAX,
    HAPPY_AGENT_TOP_UP_MIN,
    happyAgentMoneyExponent,
    happyAgentMoneyParse,
    happyAgentTopUpAmount,
    subscriptionChangeAllowed,
    type HappyAgentCreditPlan,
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
    type HappyAgentPaymentPlanProps,
    type HappyAgentPaymentSubscriptionRow,
    type HappyAgentPaymentSubscriptionsProps,
} from "happy-desktop-ui";

/** Top-up presets, in major units of the team's currency. */
export const PAYMENT_PRESETS = [10, 25, 50, 100];

function entryTitle(kind: HappyAgentPaymentsEntry["kind"]): string {
    const words = t().app.payments;
    const titles: Readonly<Record<HappyAgentPaymentsEntry["kind"], string>> = {
        top_up: words.topUp,
        charge: words.agentWork,
        refund: words.refund,
        adjustment: words.adjustment,
        other: words.ledgerEntry,
    };
    return titles[kind];
}

function formatter(currency: string, whole = false): Intl.NumberFormat {
    return numberFormat({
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
    const words = t().app.payments;
    if (method.type === "link") return "Link";
    const brand = method.brand
        ? method.brand[0]!.toUpperCase() + method.brand.slice(1)
        : words.card;
    const card = method.last4 ? words.cardEnding({ brand, last4: method.last4 }) : brand;
    if (method.expMonth === null || method.expYear === null) return card;
    // A card's expiry is written the one way cards print it.
    const date = `${String(method.expMonth).padStart(2, "0")}/${String(method.expYear % 100).padStart(2, "0")}`;
    return words.cardExpires({ card, date });
}

function actorText(entry: HappyAgentPaymentsEntry, names: ReadonlyMap<string, string | null>) {
    switch (entry.actor?.kind) {
        case "stripe":
            return "Stripe";
        case "operator":
            return t().app.payments.operator;
        case "agent":
            return t().app.who.anAgent;
        case "user":
            return (entry.actor.id ? names.get(entry.actor.id) : null) ?? t().app.payments.aMember;
        default:
            return undefined;
    }
}

function ledgerRow(
    entry: HappyAgentPaymentsEntry,
    names: ReadonlyMap<string, string | null>,
): HappyAgentPaymentsLedgerRow {
    const who = actorText(entry, names);
    const when = formatDate(entry.createdAt, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
    return {
        id: entry.id,
        // A charge says what it paid for; the other kinds say what they are.
        title: entry.kind === "charge" && entry.memo ? entry.memo : entryTitle(entry.kind),
        detail: who ? `${who} · ${when}` : when,
        amount: signedText(entry.amount),
        direction: entry.amount.minor < 0 ? "debit" : "credit",
        balanceAfter: t().app.payments.balanceAfter({ amount: moneyText(entry.balanceAfter) }),
    };
}

function subscriptionDate(at: number): string {
    return formatDate(at, {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
    });
}

function reasonText(reason: string | null): string | undefined {
    switch (reason) {
        case "insufficient_credit":
            return t().app.payments.reasonInsufficientCredit;
        case "spending_cap":
            return t().app.payments.reasonSpendingCap;
        case "price_changed":
            return t().app.payments.reasonPriceChanged;
        case "unavailable":
            return t().app.payments.reasonUnavailable;
        case "canceled":
            return t().app.payments.reasonCanceled;
        case "expired":
            return t().app.payments.reasonExpired;
        case "released":
            return t().app.payments.reasonReleased;
        case "missing":
            return t().app.payments.reasonMissing;
        default:
            return undefined;
    }
}

function subscriptionStatus(row: HappyAgentSubscription): string {
    const words = t().app.payments;
    switch (row.status) {
        case "active":
            return words.autoRenewalOn;
        case "non_renewing":
            return words.autoRenewalOff;
        case "needs_consent":
            return row.reason === "price_changed"
                ? words.priceApprovalNeeded
                : words.approvalNeeded;
        case "grace":
            return reasonText(row.reason) ?? words.paymentOverdue;
        case "ended":
            return [words.ended, reasonText(row.reason)].filter(Boolean).join(" · ");
    }
}

function subscriptionDates(row: HappyAgentSubscription): string {
    // Keep each local date and its time zone together when the row wraps.
    const words = t().app.payments;
    const when = (date: number) => subscriptionDate(date).replaceAll(" ", "\u00a0");
    const dates = [words.paidThrough({ date: when(row.paidThrough) })];
    if (row.endedAt !== null) dates.push(words.endedOn({ date: when(row.endedAt) }));
    else if (row.status === "non_renewing")
        return words.paidThroughEnds({ date: when(row.paidThrough) });
    else {
        if (row.nextAttemptAt !== null) {
            if (row.status === "active" && row.nextAttemptAt === row.paidThrough)
                return words.paidThroughRenews({ date: when(row.paidThrough) });
            const date = when(row.nextAttemptAt);
            dates.push(
                row.graceEndsAt !== null ? words.nextRetry({ date }) : words.renews({ date }),
            );
        }
        if (row.graceEndsAt !== null) dates.push(words.recoverBy({ date: when(row.graceEndsAt) }));
    }
    return dates.join(" · ");
}

function subscriptionActions(
    row: HappyAgentSubscription,
    state: HappyAgentSubscriptionsSnapshot,
    store: HappyAgentPaymentsStore,
): HappyAgentPaymentSubscriptionRow["actions"] {
    const words = t().app.payments;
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
            label: approval ? words.approveRenewal : words.turnOnAutoRenewal,
            title: approval ? words.approveRenewalTitle : words.turnOnAutoRenewalTitle,
            message: grace
                ? words.enableMessageNow({ price })
                : words.enableMessageNext({
                      price,
                      date: subscriptionDate(row.nextAttemptAt ?? row.paidThrough),
                  }),
        });
    }
    if (subscriptionChangeAllowed({ row, action: "retry" })) {
        actions.push({
            ...change("retry"),
            label: words.retryPayment,
            title: words.retryTitle,
            message: row.authorizedPrice
                ? words.retryMessageFor({ price: moneyText(row.authorizedPrice) })
                : words.retryMessage,
        });
    }
    if (subscriptionChangeAllowed({ row, action: "cancel" })) {
        const loss = row.kind === "phone" ? words.losePhone : words.loseInbox;
        actions.push({
            ...change("cancel"),
            label: grace ? words.cancelNow : words.cancelRenewal,
            title: grace ? words.cancelNowTitle : words.cancelRenewalTitle,
            message: grace
                ? words.cancelNowMessage({ loss })
                : words.cancelRenewalMessage({ date: subscriptionDate(row.paidThrough), loss }),
        });
    }
    return actions;
}

function subscriptionsProject(
    state: HappyAgentSubscriptionsSnapshot,
    store: HappyAgentPaymentsStore,
    offline: boolean,
): HappyAgentPaymentSubscriptionsProps {
    const words = t().app.payments;
    return {
        loading: state.status === "loading" && !offline,
        disabled: offline || state.status !== "ready" || state.pending !== undefined,
        error: offline
            ? words.offline
            : (state.actionError ?? (state.status === "stale" ? words.stale : undefined)),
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
                        ? words.perMonth({ price: previous })
                        : price
                          ? row.status === "needs_consent" && previous && previous !== price
                              ? words.perMonthWas({ price, previous })
                              : words.perMonth({ price })
                          : words.priceUnavailable,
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

/** An amount of the plan, without its cents when it has none: "$20", but "$19.99". */
function planMoneyText(money: HappyAgentMoney): string {
    return moneyText(money, money.minor % 10 ** happyAgentMoneyExponent(money.currency) === 0);
}

function planProject(
    plan: HappyAgentCreditPlan,
    snapshot: HappyAgentPaymentsSnapshot,
    store: HappyAgentPaymentsStore,
    target: HappyAgentPaymentsTarget,
): HappyAgentPaymentPlanProps {
    const words = t().app.payments;
    const subscription = plan.subscription;
    const price = plan.price ? planMoneyText(plan.price) : undefined;
    const pastDue = subscription?.status === "past_due";
    const date = subscription
        ? formatDate(subscription.currentPeriodEnd, {
              month: "short",
              day: "numeric",
              year: "numeric",
              // The date stays together where the words around it wrap.
          }).replaceAll(" ", "\u00a0")
        : "";
    const renews = subscription?.autoRenew === true;
    return {
        credits: words.planCredits({ amount: planMoneyText(plan.credits) }),
        ...(price ? { price: words.perMonth({ price }) } : {}),
        ...(subscription
            ? {
                  status:
                      subscription.status === "ended"
                          ? words.ended
                          : pastDue
                            ? words.paymentOverdue
                            : renews
                              ? words.autoRenewalOn
                              : words.autoRenewalOff,
                  detail:
                      subscription.status === "ended"
                          ? words.endedOn({ date })
                          : !renews
                            ? words.planEnds({ date })
                            : // The date of a payment that already failed is no next payment.
                              pastDue
                              ? words.planPastDue
                              : words.planNextPayment({ date }),
              }
            : {}),
        ...(plan.creditsExpireAfterMonths === null
            ? {}
            : { expiry: words.planExpiry({ count: plan.creditsExpireAfterMonths }) }),
        attention: pastDue,
        disabled: snapshot.redirecting !== undefined || snapshot.planSaving === true,
        ...(creditPlanOffered(plan)
            ? {
                  subscribe: {
                      loading: snapshot.redirecting === "plan",
                      onSelect: () => store.planSubscribe(target),
                  },
              }
            : {}),
        ...(pastDue
            ? {
                  method: {
                      loading: snapshot.redirecting === "setup",
                      onSelect: () => store.methodSetup(target),
                  },
              }
            : {}),
        ...(creditPlanRenewable(plan)
            ? {
                  renewal: {
                      kind: renews ? "off" : "on",
                      message: renews
                          ? pastDue
                              ? words.planOffMessagePastDue
                              : words.planOffMessage({ date })
                          : price
                            ? words.planOnMessage({ price, date })
                            : words.planOnMessageNoPrice({ date }),
                      loading: snapshot.planSaving === true,
                      onConfirm: () => store.planRenewalUpdate(!renews),
                  },
              }
            : {}),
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
    const words = t().app.payments;
    const bounds = words.bounds({
        min: moneyText({ minor: HAPPY_AGENT_TOP_UP_MIN, currency }, true),
        max: moneyText({ minor: HAPPY_AGENT_TOP_UP_MAX, currency }, true),
    });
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
            ? words.capInvalid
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
            {...(snapshot.plan
                ? { plan: planProject(snapshot.plan, snapshot, store, target) }
                : {})}
            {...(snapshot.error ? { error: snapshot.error.message } : {})}
            {...(snapshot.actionError ? { actionError: snapshot.actionError.message } : {})}
            balance={account ? moneyText(account.balance) : ""}
            balanceDetail={
                !account
                    ? ""
                    : account.balance.minor === 0 && held === 0
                      ? words.noCredit
                      : held > 0
                        ? words.availableHeld({
                              available: moneyText(account.available),
                              held: moneyText(account.held),
                          })
                        : words.available({ available: moneyText(account.available) })
            }
            cap={{
                summary: cap
                    ? words.spentOf({ spent, limit: moneyText(cap.limit) })
                    : words.spent({ spent }),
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
                      pending: words.pending({
                          amount: moneyText({ minor: pendingTotal, currency }),
                      }),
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
