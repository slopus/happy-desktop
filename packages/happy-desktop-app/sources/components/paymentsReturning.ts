import type { HappyAgentPaymentsStore } from "happy-desktop-state";

/**
 * The payments store as a surface that pays reads it: while it is read, the
 * window's focus coming back says the reader is back from any Stripe page
 * it sent them to (`openedReturn`), so a page they closed unfinished
 * gives the surface its own action back. One per store, so React sees one
 * subscription.
 */
const returning = new WeakMap<HappyAgentPaymentsStore, HappyAgentPaymentsStore>();
export function paymentsReturning(store: HappyAgentPaymentsStore): HappyAgentPaymentsStore {
    let read = returning.get(store);
    if (!read) {
        read = {
            ...store,
            subscribe(listener) {
                const release = store.subscribe(listener);
                window.addEventListener("focus", store.openedReturn);
                return () => {
                    window.removeEventListener("focus", store.openedReturn);
                    release();
                };
            },
        };
        returning.set(store, read);
    }
    return read;
}
