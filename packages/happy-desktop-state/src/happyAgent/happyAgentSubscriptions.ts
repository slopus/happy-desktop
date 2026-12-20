import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { UserError } from "../types.js";
import { t } from "happy-desktop-i18n";

const version = Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
const date = Type.Integer({ minimum: 0, maximum: 8_640_000_000_000_000 });
const optionalDate = Type.Union([date, Type.Null()]);
const optionalText = Type.Union([Type.String(), Type.Null()]);
const money = Type.Union([
    Type.Object({
        minor: Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
        currency: Type.String({ pattern: "^[a-z]{3}$" }),
    }),
    Type.Null(),
]);
// A missing or malformed quote must never become an offer for zero credits.
const subscription = Type.Object({
    id: Type.String({ minLength: 1, pattern: "^(?!\\.{1,2}$)" }),
    version,
    kind: Type.Union([Type.Literal("phone"), Type.Literal("mail")]),
    label: Type.String({ minLength: 1 }),
    status: Type.Union([
        Type.Literal("active"),
        Type.Literal("non_renewing"),
        Type.Literal("needs_consent"),
        Type.Literal("grace"),
        Type.Literal("ended"),
    ]),
    autoRenew: Type.Boolean(),
    price: money,
    authorizedPrice: money,
    period: Type.Literal("month"),
    termsVersion: version,
    paidThrough: date,
    graceEndsAt: optionalDate,
    nextAttemptAt: optionalDate,
    endedAt: optionalDate,
    reason: optionalText,
    notice: optionalText,
    canEnable: Type.Boolean(),
    canCancel: Type.Boolean(),
    canRetry: Type.Boolean(),
});
const list = Type.Object({ subscriptions: Type.Array(subscription) });
const result = Type.Object({ subscription });
const path = "v0/payments/subscriptions";

export type HappyAgentSubscription = Readonly<Static<typeof subscription>>;
export type HappyAgentSubscriptionAction = "enable" | "cancel" | "retry";
export interface HappyAgentSubscriptionChange {
    readonly row: HappyAgentSubscription;
    readonly action: HappyAgentSubscriptionAction;
}
export interface HappyAgentSubscriptionsSnapshot {
    readonly status: "loading" | "ready" | "stale";
    readonly rows: readonly HappyAgentSubscription[];
    readonly pending?: HappyAgentSubscriptionChange;
    readonly actionError?: string;
}

export async function subscriptionsRead(request: HappyCloudRequest, signal: AbortSignal) {
    const response = await request("GET", path, undefined, undefined, signal);
    if (!Value.Check(list, response)) throw new UserError(t().desktop.subscriptions.unreadable);
    return response.subscriptions;
}

/** A release is final, even if an older server advertises an action on the row. */
export function subscriptionChangeAllowed({ row, action }: HappyAgentSubscriptionChange): boolean {
    if (row.status === "ended" || row.endedAt !== null) return false;
    switch (action) {
        case "enable":
            return row.canEnable && row.price !== null;
        case "cancel":
            return row.canCancel;
        case "retry":
            return row.canRetry;
    }
}

/** Send the exact offer the person reviewed. Never retry with a newer version or price. */
export async function subscriptionChangeSend(
    request: HappyCloudRequest,
    { row, action }: HappyAgentSubscriptionChange,
) {
    const { version, price } = row;
    const body =
        action === "cancel"
            ? { version, autoRenew: false }
            : action === "retry"
              ? { version, retry: true }
              : {
                    version,
                    autoRenew: true,
                    price: price && { minor: price.minor, currency: price.currency },
                    termsVersion: row.termsVersion,
                };
    const response = await request("PUT", `${path}/${encodeURIComponent(row.id)}`, body);
    if (!Value.Check(result, response) || response.subscription.id !== row.id)
        throw new UserError(t().desktop.subscriptions.unconfirmed);
    return response.subscription;
}
