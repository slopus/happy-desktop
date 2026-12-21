import { expect, it, vi } from "vitest";
import { happyAgentSyncCreate } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentPaymentsStoreCreate } from "./happyAgentPaymentsStore.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "./happyAgentProviderCredentials.js";
import type { HappyAgentSubscription } from "./happyAgentSubscriptions.js";

const offer = {
    id: "mail/one",
    version: 2643812789103,
    kind: "mail",
    label: "dispatch@example.org",
    status: "needs_consent",
    autoRenew: true,
    price: { minor: 150, currency: "usd" },
    authorizedPrice: { minor: 125, currency: "usd" },
    period: "month",
    termsVersion: 1,
    paidThrough: 1797436800000,
    graceEndsAt: 1797696000000,
    nextAttemptAt: null,
    endedAt: null,
    reason: "price_changed",
    notice: "Approve the new monthly price.",
    canEnable: true,
    canCancel: true,
    canRetry: false,
} satisfies HappyAgentSubscription;

function billing(
    options: {
        subscriptions?: boolean;
        payments?: boolean;
        granted?: boolean;
        rows?: readonly HappyAgentSubscription[];
    } = {},
) {
    const sync = happyAgentSyncCreate();
    const capabilities = {
        feed: true,
        payments: options.payments ?? false,
        subscriptions: options.subscriptions ?? true,
    };
    sync.writer.healthReceived({
        healthy: true,
        ready: true,
        status: "ready",
        version: { daemon: "1.0.0", protocol: 30 },
        capabilities,
    });
    const grants = { granted: options.granted === false ? [] : ["payments.manage"] };
    const read = vi.fn(async (): Promise<unknown> => ({ subscriptions: options.rows ?? [offer] }));
    const put = vi.fn(
        async (_path: string, _body: unknown): Promise<unknown> => ({ subscription: offer }),
    );
    const request: HappyCloudRequest = async (method, path, body) => {
        if (path === "v0/permissions") return grants;
        if (path === "v0/payments" && options.payments) return { enabled: true, currency: "usd" };
        if (path.startsWith("v0/payments/ledger?") && options.payments) return { entries: [] };
        if (path === "v0/payments/subscriptions") return read();
        if (method === "PUT") return put(path, body);
        throw new Error(`Unexpected ${method} ${path}`);
    };
    const store = happyAgentPaymentsStoreCreate({ request, sync: sync.source });
    const ready = () => vi.waitFor(() => expect(store.get().subscriptions?.status).toBe("ready"));
    return { store, grants, read, put, ready };
}

it("never reads identities without payments.manage or the subscriptions capability", async () => {
    for (const granted of [false, true]) {
        const { store, read } = billing({ payments: true, granted, subscriptions: !granted });
        const close = store.billingSubscribe(() => undefined);
        await vi.waitFor(() => expect(store.get().loading).toBe(false));
        expect(store.get().available).toBe(granted);
        expect(store.get().subscriptions).toBeUndefined();
        expect(read).not.toHaveBeenCalled();
        close();
    }
});

it("only reads identities in Billing, without Stripe, and forgets them on close or revocation", async () => {
    const { store, read, grants, ready } = billing();
    const settings = store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().loading).toBe(false));
    expect(store.get().available).toBe(false);
    expect(read).not.toHaveBeenCalled();
    const release = store.billingSubscribe(() => undefined);
    await ready();
    expect(store.get().subscriptions?.rows).toEqual([offer]);
    release();
    expect(store.get().subscriptions?.rows).toEqual([]);
    const close = store.billingSubscribe(() => undefined);
    await ready();
    grants.granted = [];
    store.billingFocus();
    await vi.waitFor(() => expect(store.get().subscriptions).toBeUndefined());
    close();
    settings();
});

it.each([403, 404, 405])(
    "keeps card and ledger usable if subscription reads return %s",
    async (status) => {
        const { store, read } = billing({ payments: true });
        read.mockRejectedValueOnce(
            new HappyCloudRequestRefusal("Unavailable", undefined, status, null),
        );
        const close = store.billingSubscribe(() => undefined);
        await vi.waitFor(() => expect(store.get().available).toBe(true));
        expect(store.get().subscriptions).toBeUndefined();
        close();
    },
);

it("sends one exact reviewed price and version, then requires fresh consent on conflict", async () => {
    const { store, read, put, ready } = billing();
    const close = store.billingSubscribe(() => undefined);
    await ready();
    const row = store.get().subscriptions?.rows[0];
    expect.assert(row);
    read.mockResolvedValueOnce({
        subscriptions: [
            { ...offer, version: offer.version + 1, price: { minor: 175, currency: "usd" } },
        ],
    });
    put.mockRejectedValueOnce(new HappyCloudRequestRefusal("Changed", undefined, 409, null));
    store.subscriptionChange({ action: "enable", row });
    expect(store.get().subscriptions?.pending?.action).toBe("enable");
    store.subscriptionChange({ action: "enable", row });
    await vi.waitFor(() => expect(store.get().subscriptions?.rows[0]?.price?.minor).toBe(175));
    expect(store.get().subscriptions?.actionError).toContain("Review");
    store.subscriptionChange({ action: "enable", row });
    expect(put).toHaveBeenCalledExactlyOnceWith("v0/payments/subscriptions/mail%2Fone", {
        version: offer.version,
        autoRenew: true,
        price: offer.price,
        termsVersion: 1,
    });
    close();
});

it("rejects missing quotes, released identities and cross-server actions", async () => {
    const { store, put, ready } = billing({
        rows: [
            { ...offer, price: null },
            { ...offer, id: "past", status: "ended", endedAt: 1797696000000, canRetry: true },
        ],
    });
    const close = store.billingSubscribe(() => undefined);
    await ready();
    const rows = store.get().subscriptions?.rows;
    expect.assert(rows && rows[0] && rows[1]);
    store.subscriptionChange({ row: rows[0], action: "enable" });
    store.subscriptionChange({ row: rows[1], action: "retry" });
    store.subscriptionChange({ row: rows[1], action: "cancel" });
    store.subscriptionChange({ row: offer, action: "enable" });
    expect(put).not.toHaveBeenCalled();
    close();
});

it("opens Stripe again while its page is open, and forgets the page once the reader is back", async () => {
    const opened: string[] = [];
    let syncs = 0;
    const request: HappyCloudRequest = async (method, path) => {
        if (path === "v0/permissions") return { granted: ["payments.manage"] };
        if (path === "v0/payments") return { enabled: true, currency: "usd" };
        if (path.startsWith("v0/payments/ledger?")) return { entries: [] };
        if (path === "v0/members") return { members: [] };
        if (path === "v0/payments/setup")
            return { url: `https://checkout.stripe.com/s${String(opened.length)}` };
        if (path === "v0/payments/sync") {
            syncs += 1;
            return {};
        }
        throw new Error(`Unexpected ${method} ${path}`);
    };
    const store = happyAgentPaymentsStoreCreate({ request });
    const close = store.subscribe(() => undefined);
    await vi.waitFor(() => expect(store.get().available).toBe(true));
    const target = { opens: "outside" as const, open: (url: string) => opened.push(url) };

    // Nothing open: coming back does nothing.
    store.openedReturn();
    expect(syncs).toBe(0);

    store.methodSetup(target);
    await vi.waitFor(() => expect(store.get().opened).toBe("setup"));
    // The page closed unfinished: pressing again opens it again.
    store.methodSetup(target);
    await vi.waitFor(() => expect(opened).toHaveLength(2));
    expect(store.get().opened).toBe("setup");

    // Back in the window: Stripe is read again, then the page is forgotten.
    store.openedReturn();
    await vi.waitFor(() => expect(store.get().opened).toBeUndefined());
    expect(syncs).toBe(1);
    expect(store.get().redirecting).toBeUndefined();
    close();
});
