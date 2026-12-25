import type { HappyAgentPaymentsSnapshot, HappyAgentPaymentsStore } from "happy-desktop-state";
import { paymentsReturning } from "./paymentsReturning";

/** The payments store as one failed turn reads it. */
export interface PaymentsSinceFailure {
    readonly store: HappyAgentPaymentsStore;
    /** Whether a snapshot's account was read since the failure was shown. */
    accountCurrent(snapshot: HappyAgentPaymentsSnapshot): boolean;
}

/**
 * The payments store as the conversation whose turn `failureId` failed for
 * want of Happy credits reads it. Subscribing reads the account again, since
 * the server does not announce spending: one held from before the turn may
 * still show credit, or a cap not yet reached. One per store and failure, so
 * React sees one subscription.
 */
const reading = new WeakMap<HappyAgentPaymentsStore, Map<string, PaymentsSinceFailure>>();
export function paymentsSinceFailure(
    store: HappyAgentPaymentsStore,
    failureId: string,
): PaymentsSinceFailure {
    let failures = reading.get(store);
    if (!failures) reading.set(store, (failures = new Map()));
    let since = failures.get(failureId);
    if (!since) {
        const returning = paymentsReturning(store);
        let firstRead: number | undefined;
        since = {
            store: {
                ...returning,
                subscribe(listener) {
                    const release = returning.subscribe(listener);
                    firstRead ??= store.accountRefresh();
                    return release;
                },
            },
            accountCurrent: (snapshot) =>
                firstRead !== undefined &&
                snapshot.accountRead !== undefined &&
                snapshot.accountRead >= firstRead,
        };
        failures.set(failureId, since);
    }
    return since;
}
