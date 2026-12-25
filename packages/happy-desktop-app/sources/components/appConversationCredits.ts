import {
    happyAgentTopUpAmount,
    type HappyAgentPaymentsSnapshot,
    type HappyAgentPaymentsStore,
} from "happy-desktop-state";
import type { ConversationFailureCredits, CreditTopUpStage } from "happy-desktop-ui";
import { topUpChoice, topUpSelect } from "../views/AppPaymentsSettings";

/** The server takes no payments now: `503 payments_unavailable`. */
const UNAVAILABLE = "payments_unavailable";

function topUpStage(snapshot: HappyAgentPaymentsSnapshot): CreditTopUpStage {
    if (snapshot.loading) return "loading";
    if (!snapshot.available || snapshot.actionError?.code === UNAVAILABLE) return "unavailable";
    if (snapshot.opened === "topUp") return "paying";
    const opened = snapshot.openedTopUpId;
    if (opened === undefined || opened === snapshot.paidTopUpId) return "choose";
    return opened === snapshot.endedTopUpId ? "ended" : "unconfirmed";
}

/**
 * What the account says of a turn its credits did not cover. The server fails
 * a turn alike for no credit and for a monthly spending cap that is reached,
 * so the cap is looked at first: credit bought under it cannot be spent.
 */
function accountOf(
    account: HappyAgentPaymentsSnapshot["account"],
): ConversationFailureCredits["account"] {
    if (account === undefined) return undefined;
    if (account.cap !== null && account.cap.remaining.minor <= 0) return "capped";
    return account.standing.hasCredit ? "available" : undefined;
}

/**
 * The team's Happy credits as a conversation reads them, for a turn that
 * failed because they ran out: whether this reader may pay, when credit was
 * last added, and buying more through Billing's own store. No onboarding is
 * needed, and Stripe's page takes the card. `accountCurrent` says the account
 * was read since the failure; before that it says nothing of why.
 */
export function appConversationCredits(
    snapshot: HappyAgentPaymentsSnapshot,
    store: HappyAgentPaymentsStore,
    open: (url: string) => void,
    options: { readonly accountCurrent: boolean; readonly onCapRaise: () => void },
): ConversationFailureCredits {
    const stage = topUpStage(snapshot);
    // Stripe's page opens outside the conversation, which stays where it is.
    const target = { opens: "outside", open } as const;
    const account = options.accountCurrent ? accountOf(snapshot.account) : undefined;
    const reopens =
        (stage === "paying" || stage === "unconfirmed") &&
        snapshot.openedTopUpAmount === happyAgentTopUpAmount(snapshot);
    return {
        access: snapshot.access === "unknown" && snapshot.loading ? "loading" : snapshot.access,
        ...(snapshot.creditAddedAt === undefined ? {} : { addedAt: snapshot.creditAddedAt }),
        ...(account === undefined ? {} : { account }),
        onCapRaise: options.onCapRaise,
        topUp: {
            stage,
            choice: topUpChoice(snapshot),
            opening: snapshot.redirecting === "topUp",
            reopens,
            testMode: snapshot.account?.mode === "test",
            ...(snapshot.actionError && stage !== "unavailable"
                ? { error: snapshot.actionError.message }
                : {}),
            onSelect: (value) => topUpSelect(store, value),
            onCustomChange: store.topUpCustomUpdate,
            // The same payment is finished on its own page, never begun twice.
            onSubmit: () => (reopens ? store.topUpReopen(target) : store.topUpSubmit(target)),
            onRetry: () => (snapshot.available ? store.topUpSubmit(target) : store.billingFocus()),
        },
    };
}
