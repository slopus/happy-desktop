import { act, fireEvent, render, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
    happyAgentPaymentsStoreCreate,
    HappyCloudRequestRefusal,
    type HappyAgentCreditPlan,
    type HappyAgentPaymentsStore,
    type HappyCloudRequest,
} from "happy-desktop-state";
import { happyAgentSyncCreate } from "../../../happy-desktop-state/src/happyAgentConnection/happyAgentSync.js";
import { AppPaymentsSettings, useBillingSnapshot } from "../../sources/views/AppPaymentsSettings";

// jsdom has no canvas, and a button that is busy draws a spinner.
vi.mock("../../../happy-desktop-ui/src/Spinner", () => ({ Spinner: () => null }));

/*
 * Billing sells one monthly credit plan where the server has it, sends the
 * reader to Stripe to subscribe, and turns its renewal off and back on. A
 * server without the plan leaves Billing exactly as it was.
 */

const END = Date.UTC(2027, 0, 30, 12);
const usd = (minor: number) => ({ minor, currency: "usd" });
const offer: HappyAgentCreditPlan = {
    available: true,
    price: usd(2000),
    credits: usd(2000),
    creditsExpireAfterMonths: 2,
    subscription: null,
};
const active = {
    status: "active",
    currentPeriodEnd: END,
    autoRenew: true,
    mode: "live",
} as const;
const canceling = { ...active, status: "canceling", autoRenew: false } as const;
const refuse = (status: number, code: string) => () => {
    throw new HappyCloudRequestRefusal("Server words", code, status, null);
};

const stores: HappyAgentPaymentsStore[] = [];
afterEach(() => {
    for (const store of stores.splice(0)) store[Symbol.dispose]();
});

function serverCreate(plan: () => unknown, granted: readonly string[] = ["payments.manage"]) {
    const sync = happyAgentSyncCreate();
    const calls: { readonly method: string; readonly path: string; readonly body: unknown }[] = [];
    const server = {
        plan,
        checkout: (): unknown => ({ url: "https://checkout.stripe.com/plan" }),
        renewal: (_autoRenew: boolean): unknown => server.plan(),
        calls,
        sent: (method: string, path: string) =>
            calls.filter((call) => call.method === method && call.path === path),
        updated: () =>
            sync.writer.updateReceived({
                kind: "event",
                event: { type: "payments.updated", payload: {} },
            } as never),
        payments: (on: boolean) =>
            sync.writer.healthReceived({
                healthy: true,
                ready: true,
                status: "ready",
                version: { daemon: "1.0.0", protocol: 30 },
                // `creditPlan` is left out: whether the plan shows never depends on it.
                capabilities: { feed: true, payments: on },
            }),
        sync,
    };
    server.payments(true);
    const request: HappyCloudRequest = async (method, path, body) => {
        calls.push({ method, path, body });
        if (path === "v0/permissions") return { granted };
        if (path === "v0/payments") return { enabled: true, currency: "usd", mode: "live" };
        if (path.startsWith("v0/payments/ledger?")) return { entries: [] };
        if (path === "v0/payments/plan" && method === "GET") return server.plan();
        if (path === "v0/payments/plan" && method === "PUT")
            return server.renewal((body as { autoRenew: boolean }).autoRenew);
        if (path === "v0/payments/plan/checkout") return server.checkout();
        if (path === "v0/payments/setup") return { url: "https://checkout.stripe.com/setup" };
        throw new Error(`Unexpected ${method} ${path}`);
    };
    const store = happyAgentPaymentsStoreCreate({ request, sync: sync.source });
    stores.push(store);
    return { server, store };
}

function Screen(props: { store: HappyAgentPaymentsStore; open(url: string): void }) {
    const snapshot = useBillingSnapshot(props.store, true);
    return (
        <AppPaymentsSettings
            offline={false}
            snapshot={snapshot}
            store={props.store}
            target={{ opens: "outside", open: props.open }}
        />
    );
}

async function billing(plan: () => unknown, granted?: readonly string[]) {
    const { server, store } = serverCreate(plan, granted);
    const opened: string[] = [];
    const view = render(<Screen open={(url) => opened.push(url)} store={store} />);
    await vi.waitFor(() => expect(store.get().loading).toBe(false));
    await act(async () => undefined);
    const section = () => view.queryByRole("group", { name: "$20 of credits every month" });
    const press = (name: string) => fireEvent.click(view.getByRole("button", { name }));
    const confirm = (title: string, name: string) =>
        fireEvent.click(
            within(view.getByRole("dialog", { name: title })).getByRole("button", { name }),
        );
    return { server, store, opened, view, section, press, confirm };
}

/** Ids React numbers per render say nothing about how the page looks. */
const html = (container: HTMLElement) =>
    container.innerHTML.replace(/(id|for|aria-[a-z]+by)="[^"]*"/gu, "");

it("leaves Billing as it was where there is no plan to show", async () => {
    const without = await billing(refuse(404, "not_found"));
    expect(without.view.getAllByText("Add credit").length).toBeGreaterThan(0);
    const before = html(without.view.container);
    expect(before).not.toContain("payment-plan");
    without.view.unmount();
    const nothing: readonly (() => unknown)[] = [
        refuse(403, "forbidden"),
        refuse(503, "plan_unavailable"),
        () => ({ ...offer, available: false, price: null }),
        () => ({ ...offer, available: false, subscription: { ...active, status: "ended" } }),
        // An answer this build cannot read never becomes an offer.
        () => ({ ...offer, credits: undefined }),
    ];
    for (const plan of nothing) {
        const page = await billing(plan);
        expect(page.store.get().available).toBe(true);
        expect(html(page.view.container)).toBe(before);
        page.view.unmount();
    }
});

it("never asks for the plan without payments or payments.manage", async () => {
    const unpermitted = await billing(() => offer, []);
    expect(unpermitted.server.sent("GET", "v0/payments/plan")).toHaveLength(0);
    const { server, store } = serverCreate(() => offer);
    server.payments(false);
    const close = store.billingSubscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().loading).toBe(false));
    expect(server.sent("GET", "v0/payments/plan")).toHaveLength(0);
    close();
});

it("offers the plan at the server's price, and says how long credits last only when they expire", async () => {
    const page = await billing(() => ({ ...offer, price: usd(1999) }));
    expect(page.section()?.textContent).toContain("$19.99/month");
    expect(page.section()?.textContent).toContain("Each month’s credits last 2 months");
    expect(page.view.container.textContent).toContain("The credits go to this server");
    page.server.plan = () => ({ ...offer, creditsExpireAfterMonths: null });
    act(() => page.store.billingFocus());
    await vi.waitFor(() => expect(page.section()?.textContent).not.toContain("last"));
    expect(page.section()?.textContent).toContain("$20/month");
});

it("subscribes at Stripe, and shows the subscription once the reader is back", async () => {
    const page = await billing(() => offer);
    page.press("Subscribe");
    await vi.waitFor(() => expect(page.opened).toEqual(["https://checkout.stripe.com/plan"]));
    expect(page.server.sent("POST", "v0/payments/plan/checkout")[0]?.body).toEqual({
        idempotencyKey: expect.any(String),
        returnTo: "app",
    });

    // Back without paying: the offer stands, and subscribing again is a new checkout.
    act(() => void window.dispatchEvent(new Event("focus")));
    await vi.waitFor(() =>
        expect(page.server.sent("GET", "v0/payments/plan").length).toBeGreaterThan(1),
    );
    await vi.waitFor(() =>
        expect(page.view.getByRole("button", { name: "Subscribe" })).toHaveProperty(
            "disabled",
            false,
        ),
    );
    page.press("Subscribe");
    await vi.waitFor(() => expect(page.opened).toHaveLength(2));
    const keys = page.server
        .sent("POST", "v0/payments/plan/checkout")
        .map((call) => (call.body as { idempotencyKey: string }).idempotencyKey);
    expect(new Set(keys).size).toBe(2);

    // Paid: the window's focus reads the subscription.
    page.server.plan = () => ({ ...offer, subscription: active });
    act(() => void window.dispatchEvent(new Event("focus")));
    await vi.waitFor(() => expect(page.section()?.textContent).toContain("Auto-renewal on"));
    expect(page.section()?.textContent).toContain("Next payment Jan\u00a030,\u00a02027");
    expect(page.view.queryByRole("button", { name: "Subscribe" })).toBeNull();
});

it("follows payments.updated", async () => {
    const page = await billing(() => offer);
    page.server.plan = () => ({ ...offer, subscription: active });
    act(() => page.server.sync.writer.bootstrapReceived({} as never));
    act(() => page.server.updated());
    await vi.waitFor(() => expect(page.section()?.textContent).toContain("Auto-renewal on"));
});

it("reuses the key of a checkout that never answered, and drops it once refused", async () => {
    const page = await billing(() => offer);
    const checkouts = () =>
        page.server
            .sent("POST", "v0/payments/plan/checkout")
            .map((call) => (call.body as { idempotencyKey: string }).idempotencyKey);
    const attempt = async (count: number) => {
        page.press("Subscribe");
        await vi.waitFor(() => expect(checkouts()).toHaveLength(count));
        await vi.waitFor(() => expect(page.store.get().redirecting).toBeUndefined());
        await act(async () => undefined);
    };
    page.server.checkout = () => {
        throw new TypeError("fetch failed");
    };
    await attempt(1);
    page.server.checkout = refuse(503, "plan_unavailable");
    await attempt(2);
    expect(checkouts()[1]).toBe(checkouts()[0]);
    expect(page.view.container.textContent).toContain(
        "The monthly credit plan isn't available right now.",
    );
    await attempt(3);
    expect(checkouts()[2]).not.toBe(checkouts()[1]);
    expect(page.opened).toEqual([]);
});

it("shows the subscription someone else began when the checkout is refused as active", async () => {
    const page = await billing(() => offer);
    page.server.checkout = refuse(409, "plan_active");
    page.server.plan = () => ({ ...offer, subscription: active });
    page.press("Subscribe");
    await vi.waitFor(() => expect(page.section()?.textContent).toContain("Auto-renewal on"));
    expect(page.view.container.textContent).toContain(
        "This server already has the monthly credit plan.",
    );
    expect(page.opened).toEqual([]);
});

it("turns renewal off and back on, each once confirmed", async () => {
    const page = await billing(() => ({ ...offer, subscription: active }));
    page.server.renewal = (autoRenew) => {
        page.server.plan = () => ({ ...offer, subscription: autoRenew ? active : canceling });
        return page.server.plan();
    };
    page.press("Turn off auto-renewal");
    const dialog = page.view.getByRole("dialog", { name: "Turn off auto-renewal?" });
    expect(dialog.textContent).toContain("It ends Jan\u00a030,\u00a02027.");
    expect(dialog.textContent).toContain("Credits already added to this server are kept.");
    expect(page.server.sent("PUT", "v0/payments/plan")).toHaveLength(0);
    page.confirm("Turn off auto-renewal?", "Cancel");
    expect(page.view.queryByRole("dialog")).toBeNull();
    expect(page.server.sent("PUT", "v0/payments/plan")).toHaveLength(0);

    page.press("Turn off auto-renewal");
    page.confirm("Turn off auto-renewal?", "Turn off auto-renewal");
    await vi.waitFor(() =>
        expect(page.section()?.textContent).toContain("Ends Jan\u00a030,\u00a02027"),
    );
    expect(page.section()?.textContent).toContain("Auto-renewal off");
    await vi.waitFor(() => expect(page.store.get().planSaving).toBe(false));
    await act(async () => undefined);

    page.press("Turn on auto-renewal");
    expect(page.view.getByRole("dialog").textContent).toContain(
        "Stripe will charge $20 on Jan\u00a030,\u00a02027",
    );
    page.confirm("Turn on auto-renewal?", "Turn on auto-renewal");
    await vi.waitFor(() =>
        expect(page.section()?.textContent).toContain("Next payment Jan\u00a030,\u00a02027"),
    );
    expect(page.server.sent("PUT", "v0/payments/plan").map((call) => call.body)).toEqual([
        { autoRenew: false },
        { autoRenew: true },
    ]);
});

it("keeps showing a subscription once the plan is off, and says calmly when renewal can't come back", async () => {
    const off = { ...offer, available: false, price: null };
    const page = await billing(() => ({ ...off, subscription: active }));
    page.server.renewal = () => {
        page.server.plan = () => ({ ...off, subscription: canceling });
        return page.server.plan();
    };
    page.press("Turn off auto-renewal");
    page.confirm("Turn off auto-renewal?", "Turn off auto-renewal");
    await vi.waitFor(() => expect(page.section()?.textContent).toContain("Auto-renewal off"));
    await vi.waitFor(() => expect(page.store.get().planSaving).toBe(false));
    await act(async () => undefined);
    expect(page.view.queryByRole("button", { name: "Subscribe" })).toBeNull();

    page.server.renewal = refuse(503, "plan_unavailable");
    page.press("Turn on auto-renewal");
    page.confirm("Turn on auto-renewal?", "Turn on auto-renewal");
    await vi.waitFor(() =>
        expect(page.view.container.textContent).toContain(
            "The monthly credit plan isn't available right now. Credits already added are kept.",
        ),
    );
    expect(page.section()?.textContent).toContain("Auto-renewal off");
});

it("reads the plan again when a renewal change conflicts", async () => {
    const page = await billing(() => ({ ...offer, subscription: active }));
    page.server.renewal = refuse(409, "conflict");
    page.server.plan = () => ({ ...offer, subscription: { ...active, status: "ended" } });
    page.press("Turn off auto-renewal");
    page.confirm("Turn off auto-renewal?", "Turn off auto-renewal");
    await vi.waitFor(() => expect(page.section()?.textContent).toContain("Ended"));
    expect(page.view.container.textContent).toContain("This subscription changed.");
    expect(page.view.getByRole("button", { name: "Subscribe" })).toBeTruthy();
});

it("leads a payment that failed to the payment method", async () => {
    const page = await billing(() => ({
        ...offer,
        subscription: { ...active, status: "past_due" },
    }));
    expect(page.section()?.textContent).toContain("Payment overdue");
    expect(page.section()?.textContent).not.toContain("Next payment");
    expect(page.view.queryByRole("button", { name: "Subscribe" })).toBeNull();
    page.press("Update payment method");
    await vi.waitFor(() => expect(page.opened).toEqual(["https://checkout.stripe.com/setup"]));
});
