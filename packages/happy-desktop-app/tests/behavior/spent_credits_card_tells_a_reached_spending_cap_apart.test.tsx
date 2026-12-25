import { act, cleanup, render } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
    happyAgentPaymentsStoreCreate,
    type HappyAgentPaymentsStore,
    type HappyCloudRequest,
} from "happy-desktop-state";
import type { ConversationFailureCredits } from "happy-desktop-ui";
import { appConversationCredits } from "../../sources/components/appConversationCredits";
import { paymentsSinceFailure } from "../../sources/components/paymentsSinceFailure";

/*
 * The server fails a turn alike when the team's Happy credits ran out and
 * when its monthly spending cap is reached. Only the account tells them
 * apart, and only one read since the failure.
 */

function serverCreate() {
    const server = {
        granted: ["payments.manage"],
        hasCredit: false,
        /** What the cap still allows; undefined is no cap. */
        capLeft: undefined as number | undefined,
        held: undefined as Promise<void> | undefined,
        fails: false,
    };
    const usd = (minor: number) => ({ minor, currency: "usd" });
    const request: HappyCloudRequest = async (method, path) => {
        if (path === "v0/permissions") return { granted: server.granted };
        if (path === "v0/payments") {
            await server.held;
            if (server.fails) throw new Error("offline");
            return {
                enabled: true,
                currency: "usd",
                available: usd(server.hasCredit ? 1240 : 0),
                cap:
                    server.capLeft === undefined
                        ? null
                        : { limit: usd(20_000), remaining: usd(server.capLeft), resetsAt: 9 },
                standing: { hasPaymentMethod: false, paidUp: true, hasCredit: server.hasCredit },
                pendingTopUps: [],
            };
        }
        if (path.startsWith("v0/payments/ledger?")) return { entries: [] };
        throw new Error(`Unexpected ${method} ${path}`);
    };
    return { server, store: happyAgentPaymentsStoreCreate({ request }) };
}

function failureShow(store: HappyAgentPaymentsStore, failureId = "failed") {
    const seen: { current?: ConversationFailureCredits } = {};
    const onCapRaise = vi.fn();
    function Card(props: { readonly failureId: string }) {
        const since = paymentsSinceFailure(store, props.failureId);
        const snapshot = useSyncExternalStore(since.store.subscribe, since.store.get);
        seen.current = appConversationCredits(snapshot, since.store, () => undefined, {
            accountCurrent: since.accountCurrent(snapshot),
            onCapRaise,
        });
        return null;
    }
    const view = render(<Card failureId={failureId} />);
    return {
        account: () => seen.current?.account,
        access: () => seen.current?.access,
        fail: (id: string) => view.rerender(<Card failureId={id} />),
        raise: () => seen.current?.onCapRaise?.(),
        onCapRaise,
    };
}

const read = (store: HappyAgentPaymentsStore) =>
    vi.waitFor(() => expect(store.get().account).toBeDefined());

afterEach(cleanup);

it.each([
    ["credit left and the cap reached", true, 0, "capped"],
    ["both the credit and the cap exhausted", false, 0, "capped"],
    ["no credit and room under the cap", false, 1, undefined],
    ["no credit and no cap", false, undefined, undefined],
    ["credit left and room under the cap", true, 1, "available"],
] as const)("reads an account with %s", async (_name, hasCredit, capLeft, expected) => {
    const { server, store } = serverCreate();
    Object.assign(server, { hasCredit, capLeft });
    const card = failureShow(store);
    await act(() => read(store));
    expect(card.access()).toBe("allowed");
    expect(card.account()).toBe(expected);
    card.raise();
    expect(card.onCapRaise).toHaveBeenCalledOnce();
});

it("says nothing of the cap while the account is unread, or could not be read", async () => {
    const { server, store } = serverCreate();
    server.capLeft = 0;
    let release = () => undefined as void;
    server.held = new Promise((resolve) => (release = resolve));
    const card = failureShow(store);
    await act(() => vi.waitFor(() => expect(card.access()).toBe("allowed")));
    expect(card.account()).toBeUndefined();
    server.fails = true;
    release();
    await act(() => vi.waitFor(() => expect(store.get().loading).toBe(false)));
    expect(card.account()).toBeUndefined();
});

it("does not read the account for a member who may not pay", async () => {
    const { server, store } = serverCreate();
    Object.assign(server, { granted: [], capLeft: 0 });
    const card = failureShow(store);
    await act(() => vi.waitFor(() => expect(card.access()).toBe("denied")));
    expect(card.account()).toBeUndefined();
});

it("reads the account again for each failure, and follows the cap being raised", async () => {
    const { server, store } = serverCreate();
    server.hasCredit = true;
    server.capLeft = 500;
    // Billing holds the account from before the turn, and spending is not announced.
    const close = store.subscribe(() => undefined);
    await read(store);
    server.capLeft = 0;
    const card = failureShow(store, "first");
    expect(card.account()).toBeUndefined();
    await act(() => vi.waitFor(() => expect(card.account()).toBe("capped")));

    server.capLeft = 5_000;
    store.billingFocus();
    await act(() => vi.waitFor(() => expect(card.account()).toBe("available")));

    server.capLeft = 0;
    card.fail("second");
    expect(card.account()).toBeUndefined();
    await act(() => vi.waitFor(() => expect(card.account()).toBe("capped")));
    close();
});
