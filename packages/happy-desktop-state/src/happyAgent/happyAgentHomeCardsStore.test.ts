import { afterEach, describe, expect, it, vi } from "vitest";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import type { UserError } from "../types.js";
import { HappyCloudRequestRefusal } from "./happyAgentProviderCredentials.js";
import {
    happyAgentHomeCardsStoreCreate,
    type HappyAgentHomeCardsStore,
} from "./happyAgentHomeCardsStore.js";

const AUDIT = {
    id: "audit-deps",
    title: "Audit a dependency",
    text: "Check one package for risk",
    emoji: "🔍",
    image: null,
    action: { label: "Audit the dependency" },
};
const GRINDERS = {
    id: "grinders",
    title: "Compare grinders",
    text: "Burr size and price",
    emoji: null,
    image: {
        url: "/v0/home-cards/images/abc123",
        digest: "abc123",
        mime: "image/png",
        width: 512,
        height: 512,
        thumbhash: "5faBHQg5gIyLhrhYiHB5B1iHCEiIh4CHSA==",
    },
    action: { label: "Build grinder comparison" },
};

const stores: HappyAgentHomeCardsStore[] = [];

/** A connection whose events the test sends one by one. */
function connection() {
    const queue: HappyAgentSyncInput[] = [];
    let wake: (() => void) | undefined;
    const sync: HappyAgentSync = {
        async *follow({ signal }) {
            while (!signal.aborted) {
                const next = queue.shift();
                if (next) {
                    yield next;
                    continue;
                }
                await new Promise<void>((resume) => {
                    wake = resume;
                    signal.addEventListener("abort", () => resume(), { once: true });
                });
            }
        },
        health: () => undefined,
    };
    return {
        sync,
        updated(): void {
            queue.push({
                kind: "update",
                update: { kind: "event", event: { type: "home_cards.updated", payload: {} } },
            } as never);
            wake?.();
        },
    };
}

function created(
    answer: () => unknown,
    sync?: HappyAgentSync,
    onReadFailure?: (error: UserError) => void,
) {
    const request = vi.fn((method: string, path: string): Promise<unknown> => {
        expect(`${method} ${path}`).toBe("GET v0/home-cards");
        const value = answer();
        return value instanceof Error ? Promise.reject(value) : Promise.resolve(value);
    });
    const store = happyAgentHomeCardsStoreCreate({
        request,
        endpoint: "https://cloud.example/",
        ...(sync ? { sync } : {}),
        ...(onReadFailure ? { onReadFailure } : {}),
    });
    stores.push(store);
    return { store, request };
}

afterEach(() => {
    for (const store of stores.splice(0)) store[Symbol.dispose]();
});

describe("home cards", () => {
    it("reads the cards in the server's order: a picture under the server, an emoji, or nothing", async () => {
        const { store } = created(() => ({
            cards: [AUDIT, GRINDERS, { ...AUDIT, id: "x", emoji: null }],
        }));
        store.subscribe(() => undefined);
        await vi.waitFor(() => expect(store.get().cards).toHaveLength(3));
        expect(store.get().cards).toEqual([
            {
                id: "audit-deps",
                title: "Audit a dependency",
                text: "Check one package for risk",
                icon: { kind: "emoji", emoji: "🔍" },
                actionLabel: "Audit the dependency",
            },
            {
                id: "grinders",
                title: "Compare grinders",
                text: "Burr size and price",
                icon: {
                    kind: "image",
                    url: "https://cloud.example/v0/home-cards/images/abc123?v=abc123",
                    thumbhash: "5faBHQg5gIyLhrhYiHB5B1iHCEiIh4CHSA==",
                    width: 512,
                    height: 512,
                },
                actionLabel: "Build grinder comparison",
            },
            {
                id: "x",
                title: "Audit a dependency",
                text: "Check one package for risk",
                actionLabel: "Audit the dependency",
            },
        ]);
    });

    it("reads nothing until the home screen subscribes", () => {
        const { request } = created(() => ({ cards: [AUDIT] }));
        expect(request).not.toHaveBeenCalled();
    });

    it("shows nothing when the read fails, and notes why", async () => {
        const failures: UserError[] = [];
        const { store } = created(
            () => new HappyCloudRequestRefusal("Not here", undefined, 404, undefined),
            undefined,
            (error) => failures.push(error),
        );
        store.subscribe(() => undefined);
        await vi.waitFor(() => expect(failures).toHaveLength(1));
        expect(store.get().cards).toEqual([]);
    });

    it("reads again on home_cards.updated, keeping unchanged cards' identity", async () => {
        const live = connection();
        let cards: unknown[] = [AUDIT];
        const { store, request } = created(() => ({ cards }), live.sync);
        store.subscribe(() => undefined);
        await vi.waitFor(() => expect(store.get().cards).toHaveLength(1));
        const first = store.get().cards[0];
        cards = [AUDIT, GRINDERS];
        live.updated();
        await vi.waitFor(() => expect(store.get().cards).toHaveLength(2));
        expect(store.get().cards[0]).toBe(first);
        expect(request).toHaveBeenCalledTimes(2);
    });
});
