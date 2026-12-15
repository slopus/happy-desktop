import { createStore } from "zustand/vanilla";
import type { HappyAgentMoney } from "./happyAgentPaymentsStore.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";

/** Promotions this client reads by ID. `card-bonus`: credit for putting a card on file. */
export type HappyAgentPromotionId = "card-bonus";

/** `notEligible`: this reader cannot claim it, as `reason` says. */
export type HappyAgentPromotionStatus = "available" | "claimed" | "notEligible";

/** One thing a promotion's reward can be spent on, as the server words it. */
export interface HappyAgentPromotionPerk {
    readonly emoji: string;
    readonly title: string;
    readonly detail: string;
}

/** A promotion the server runs, as it stands for the reader. */
export interface HappyAgentPromotion {
    readonly id: HappyAgentPromotionId;
    readonly title: string;
    /** The selling line, such as "$10 to try everything". */
    readonly headline: string;
    readonly description: string;
    readonly howTo: string;
    /** Up to eight. */
    readonly perks: readonly HappyAgentPromotionPerk[];
    readonly reward: {
        readonly credit: HappyAgentMoney;
        /** How long the credit lasts once granted. */
        readonly expiresInDays: number;
    };
    readonly status: HappyAgentPromotionStatus;
    readonly claimedAt: number | null;
    readonly reason: string | null;
    readonly endsAt: number | null;
}

export interface HappyAgentPromotionSnapshot {
    /** `null` while unread, and where the server has none, switched off or unreadable. */
    readonly promotion: HappyAgentPromotion | null;
}

/** One promotion of a Happy Cloud server, read when its surface asks. */
export interface HappyAgentPromotionStore {
    get(): HappyAgentPromotionSnapshot;
    subscribe(listener: () => void): () => void;
    /** Reads the promotion again; a refusal or failure reads as none. */
    promotionRead(): void;
    [Symbol.dispose](): void;
}

const STATUSES: readonly HappyAgentPromotionStatus[] = ["available", "claimed", "notEligible"];

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function textOf(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function textOrNull(value: unknown): string | null {
    return typeof value === "string" && value.length > 0 ? value : null;
}

function timeOrNull(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function wholeOf(value: unknown): number | undefined {
    return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : undefined;
}

const PERKS_MAX = 8;

function perksOf(value: unknown): readonly HappyAgentPromotionPerk[] {
    return (Array.isArray(value) ? value : [])
        .flatMap((entry) => {
            const perk = recordOf(entry);
            const title = textOf(perk?.title);
            return perk && title !== ""
                ? [{ emoji: textOf(perk.emoji), title, detail: textOf(perk.detail) }]
                : [];
        })
        .slice(0, PERKS_MAX);
}

function promotionOf(id: HappyAgentPromotionId, value: unknown): HappyAgentPromotion | null {
    const body = recordOf(value);
    const reward = recordOf(body?.reward);
    const credit = recordOf(reward?.credit);
    const minor = wholeOf(credit?.minor);
    const currency = textOf(credit?.currency);
    const expiresInDays = wholeOf(reward?.expiresInDays);
    const status = STATUSES.find((status) => status === body?.status);
    if (body?.id !== id || !minor || !currency || !expiresInDays || !status) return null;
    return {
        id,
        title: textOf(body.title),
        headline: textOf(body.headline),
        description: textOf(body.description),
        howTo: textOf(body.howTo),
        perks: perksOf(body.perks),
        reward: { credit: { minor, currency }, expiresInDays },
        status,
        claimedAt: timeOrNull(body.claimedAt),
        reason: textOrNull(body.reason),
        endsAt: timeOrNull(body.endsAt),
    };
}

export function happyAgentPromotionStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly id: HappyAgentPromotionId;
}): HappyAgentPromotionStore {
    const store = createStore<HappyAgentPromotionSnapshot>()(() => ({ promotion: null }));
    let disposed = false;
    let reading: AbortController | undefined;

    return {
        get: () => store.getState(),
        subscribe: (listener) => store.subscribe(listener),
        promotionRead() {
            if (disposed) return;
            reading?.abort();
            const current = new AbortController();
            reading = current;
            void deps
                .request("GET", `v0/promotions/${deps.id}`, undefined, undefined, current.signal)
                // `404 promotion_not_found`: none, or switched off. Any other failure reads the same.
                .then(
                    (answer) => promotionOf(deps.id, answer),
                    () => null,
                )
                .then((promotion) => {
                    if (disposed || current.signal.aborted) return;
                    reading = undefined;
                    store.setState({ promotion }, true);
                });
        },
        [Symbol.dispose]() {
            disposed = true;
            reading?.abort();
            reading = undefined;
        },
    };
}
