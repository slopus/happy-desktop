import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { UserError } from "../types.js";
import { t } from "happy-desktop-i18n";

const money = Type.Object({
    minor: Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER }),
    currency: Type.String({ pattern: "^[a-z]{3}$" }),
});
// A missing or malformed price must never become an offer for nothing.
const plan = Type.Object({
    available: Type.Boolean(),
    price: Type.Union([money, Type.Null()]),
    credits: money,
    creditsExpireAfterMonths: Type.Union([Type.Integer({ minimum: 1 }), Type.Null()]),
    subscription: Type.Union([
        Type.Object({
            status: Type.Union([
                Type.Literal("active"),
                Type.Literal("past_due"),
                Type.Literal("canceling"),
                Type.Literal("ended"),
            ]),
            currentPeriodEnd: Type.Integer({ minimum: 0, maximum: 8_640_000_000_000_000 }),
            autoRenew: Type.Boolean(),
            mode: Type.Union([Type.Literal("test"), Type.Literal("live")]),
        }),
        Type.Null(),
    ]),
});
const path = "v0/payments/plan";

/** The monthly credit plan as the server sells it, and this server's subscription to it. */
export type HappyAgentCreditPlan = Readonly<Static<typeof plan>>;

/** Whether a checkout may be opened: the plan is sold, and nothing is running or past due. */
export function creditPlanOffered(plan: HappyAgentCreditPlan): boolean {
    return (
        plan.available &&
        plan.price !== null &&
        (plan.subscription === null || plan.subscription.status === "ended")
    );
}

/** Whether renewal can be turned off or back on: only while a subscription has not ended. */
export function creditPlanRenewable(plan: HappyAgentCreditPlan): boolean {
    return plan.subscription !== null && plan.subscription.status !== "ended";
}

export async function creditPlanRead(
    request: HappyCloudRequest,
    signal: AbortSignal,
): Promise<HappyAgentCreditPlan> {
    const answer = await request("GET", path, undefined, undefined, signal);
    if (!Value.Check(plan, answer)) throw new UserError(t().desktop.subscriptions.unreadable);
    return answer;
}

export async function creditPlanRenewalSend(
    request: HappyCloudRequest,
    autoRenew: boolean,
): Promise<HappyAgentCreditPlan> {
    const answer = await request("PUT", path, { autoRenew });
    if (!Value.Check(plan, answer)) throw new UserError(t().desktop.payments.changeUnconfirmed);
    return answer;
}
