import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, expect, it, vi } from "vitest";
import {
    HappyCloudRequestRefusal,
    happyAgentPaymentsStoreCreate,
    type HappyAgentPaymentsStore,
    type HappyCloudRequest,
} from "happy-desktop-state";
import { CreditTopUpDialog } from "happy-desktop-ui";
import { appConversationCredits } from "../../sources/components/appConversationCredits";
import { paymentsReturning } from "../../sources/components/paymentsReturning";

// jsdom has no canvas, and a busy button draws a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));

/*
 * Add credit, from a conversation whose turn the team's Happy credits did not
 * cover, goes straight to the amounts whether or not a card is on file. It
 * offers no promotion and asks for none, needs no onboarding, and says what
 * the server knows of the payment.
 */

function serverCreate(card: boolean) {
    const server = {
        state: "open" as "open" | "paid" | "ended",
        pending: false,
        refuse: false,
        ledger: [] as unknown[],
        asked: [] as string[],
        amounts: [] as unknown[],
        keys: [] as unknown[],
    };
    const topUp = () => ({ id: "top-1", state: server.state });
    const request: HappyCloudRequest = async (method, path, body) => {
        server.asked.push(`${method} ${path}`);
        if (path === "v0/permissions") return { granted: ["payments.manage"] };
        if (path === "v0/payments")
            return {
                enabled: true,
                mode: "live",
                currency: "usd",
                paymentMethod: card
                    ? { type: "card", brand: "visa", last4: "4242", expMonth: 4, expYear: 2030 }
                    : null,
                standing: { hasPaymentMethod: card, paidUp: true, hasCredit: false },
                pendingTopUps: server.pending ? [topUp()] : [],
            };
        if (path.startsWith("v0/payments/ledger?")) return { entries: server.ledger };
        if (path === "v0/payments/sync") return {};
        if (path === "v0/payments/top-ups") {
            if (server.refuse)
                throw new HappyCloudRequestRefusal(
                    "Payments are off.",
                    "payments_unavailable",
                    503,
                    {},
                );
            const sent = body as { amount: { minor: number }; idempotencyKey: string };
            server.amounts.push(sent.amount.minor);
            server.keys.push(sent.idempotencyKey);
            server.pending = true;
            return { topUp: topUp(), url: "https://checkout.stripe.com/pay" };
        }
        throw new Error(`Unexpected ${method} ${path}`);
    };
    return { server, request };
}

function Screen(props: {
    readonly store: HappyAgentPaymentsStore;
    readonly open: (url: string) => void;
}) {
    const store = paymentsReturning(props.store);
    const snapshot = useSyncExternalStore(store.subscribe, store.get);
    const credits = appConversationCredits(snapshot, store, props.open, {
        accountCurrent: true,
        onCapRaise: () => undefined,
    });
    return (
        <>
            <output>{`${credits.access} ${String(credits.addedAt ?? "none")}`}</output>
            <CreditTopUpDialog {...credits.topUp} onClose={() => undefined} />
        </>
    );
}

async function topUpOpen(card: boolean) {
    const { server, request } = serverCreate(card);
    const store = happyAgentPaymentsStoreCreate({ request });
    const open = vi.fn();
    render(<Screen open={open} store={store} />);
    await vi.waitFor(() => expect(store.get().available).toBe(true));
    await screen.findByText("allowed none");
    return { server, store, open };
}

const action = (name: string) => screen.getByRole("button", { name });

afterEach(cleanup);

it.each([
    ["without a card", false],
    ["with a card", true],
])("shows an owner %s the amounts first, and no promotion", async (_name, card) => {
    const { server, open } = await topUpOpen(card);
    for (const amount of ["$10", "$25", "$50", "$100", "Other"]) action(amount);
    expect(document.body.textContent).not.toMatch(/bonus|free|promotion|offer|valid for|skip/iu);
    expect(screen.queryByRole("button", { name: /add (a )?card/iu })).toBeNull();

    fireEvent.click(action("$50"));
    fireEvent.click(action("Add credit"));
    await vi.waitFor(() =>
        expect(open).toHaveBeenCalledExactlyOnceWith("https://checkout.stripe.com/pay"),
    );
    expect(server.amounts).toEqual([5000]);
    expect(server.asked.filter((path) => /promotion|onboarding|setup/u.test(path))).toEqual([]);
});

it("finishes a cancelled payment on its own page, and never says credit was added before the server does", async () => {
    const { server, store, open } = await topUpOpen(false);
    fireEvent.click(action("Add credit"));
    await screen.findByText(/Finish paying in your browser/u);
    await vi.waitFor(() => expect(store.get().redirecting).toBeUndefined());

    // Back in the window with nothing paid.
    act(() => void window.dispatchEvent(new Event("focus")));
    await screen.findByText(/hasn’t confirmed a payment yet/u);
    screen.getByText("allowed none");
    fireEvent.click(action("Open Stripe again"));
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    expect(server.keys[1]).toBe(server.keys[0]);

    server.state = "paid";
    server.pending = false;
    server.ledger = [
        { id: "1", kind: "top_up", amount: { minor: 2500, currency: "usd" }, createdAt: 800 },
    ];
    act(() => void window.dispatchEvent(new Event("focus")));
    await screen.findByText("allowed 800");
});

it("says a payment that ended added nothing, and lets another begin", async () => {
    const { server, store, open } = await topUpOpen(false);
    fireEvent.click(action("Add credit"));
    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
    await vi.waitFor(() => expect(store.get().redirecting).toBeUndefined());
    server.state = "ended";
    server.pending = false;
    act(() => void window.dispatchEvent(new Event("focus")));
    await screen.findByText(/didn’t go through, so no credit was added/u);
    server.state = "open";
    fireEvent.click(action("Add credit"));
    await vi.waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    expect(server.keys.at(-1)).not.toBe(server.keys[0]);
});

it("says payments are off, and tries again when asked", async () => {
    const { server, open } = await topUpOpen(false);
    server.refuse = true;
    fireEvent.click(action("Add credit"));
    await screen.findByText(/Payments aren’t available right now/u);
    expect(open).not.toHaveBeenCalled();
    server.refuse = false;
    fireEvent.click(action("Try again"));
    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
});
