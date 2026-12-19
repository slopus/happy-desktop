import { createStore } from "zustand/vanilla";
import type { UserError } from "../types.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyCloudRequest } from "./happyAgentProviderCredentials.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import { happyAgentUserError, referencesPreserve } from "./happyAgentSupport.js";

/**
 * What a home card wears beside its title: an emoji, or a picture the server
 * keeps, painted over its ThumbHash (transparency kept) until it loads.
 */
export type HappyAgentHomeCardIcon =
    | { readonly kind: "emoji"; readonly emoji: string }
    | {
          readonly kind: "image";
          /** Absolute, and named by the picture's digest so a new one is a new address. */
          readonly url: string;
          readonly thumbhash: string;
          readonly width: number;
          readonly height: number;
      };

/**
 * One suggestion on the home screen, as every member reads it from
 * `GET /v0/home-cards`. Its context and its action's prompt stay on the
 * server: taking the action asks the server to start the chat.
 */
export interface HappyAgentHomeCard {
    readonly id: string;
    readonly title: string;
    readonly text: string;
    readonly icon?: HappyAgentHomeCardIcon;
    /** What the card's one button says, such as "Audit the dependency". */
    readonly actionLabel: string;
}

export interface HappyAgentHomeCardsSnapshot {
    /** In the server's order; empty until read, when there are none, and when the read failed. */
    readonly cards: readonly HappyAgentHomeCard[];
}

/**
 * The server's home cards for the home screen, read when the screen first
 * shows them on this connection and again whenever `home_cards.updated` says
 * they changed. Kept in memory for the connection's lifetime only. A failed
 * read shows nothing: the home screen simply has no cards.
 */
export interface HappyAgentHomeCardsStore {
    get(): HappyAgentHomeCardsSnapshot;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function stringOf(value: unknown): string | undefined {
    return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** The card's picture if it has one, else its emoji, else nothing. */
function iconRead(
    endpoint: string,
    card: Record<string, unknown>,
): HappyAgentHomeCardIcon | undefined {
    const image = recordOf(card.image);
    const path = stringOf(image?.url);
    const digest = stringOf(image?.digest);
    if (image && path?.startsWith("/") && digest) {
        const width = image.width;
        const height = image.height;
        return {
            kind: "image",
            url: happyAgentImageUrl(endpoint, path, digest),
            thumbhash: typeof image.thumbhash === "string" ? image.thumbhash : "",
            width: typeof width === "number" && width > 0 ? width : 0,
            height: typeof height === "number" && height > 0 ? height : 0,
        };
    }
    const emoji = stringOf(typeof card.emoji === "string" ? card.emoji.trim() : undefined);
    return emoji ? { kind: "emoji", emoji } : undefined;
}

function cardRead(endpoint: string, value: unknown): HappyAgentHomeCard | undefined {
    const card = recordOf(value);
    const id = stringOf(card?.id);
    const title = stringOf(card?.title);
    const text = typeof card?.text === "string" ? card.text : undefined;
    const actionLabel = stringOf(recordOf(card?.action)?.label);
    if (id === undefined || title === undefined || text === undefined || !actionLabel)
        return undefined;
    const icon = iconRead(endpoint, card!);
    return { id, title, text, actionLabel, ...(icon ? { icon } : {}) };
}

const EMPTY: HappyAgentHomeCardsSnapshot = { cards: [] };

export function happyAgentHomeCardsStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    /** The server's base URL, which the cards' picture paths are under. */
    readonly endpoint: string;
    readonly sync?: HappyAgentSync;
    /** Where a failed read is noted; it is never shown. */
    readonly onReadFailure?: (error: UserError) => void;
}): HappyAgentHomeCardsStore {
    const store = createStore<HappyAgentHomeCardsSnapshot>()(() => EMPTY);
    let listeners = 0;
    let disposed = false;
    let reading = false;
    let readAgain = false;
    let follow: AbortController | undefined;

    const read = async (): Promise<void> => {
        const answer = recordOf(await deps.request("GET", "v0/home-cards"));
        if (disposed) return;
        const cards = Array.isArray(answer?.cards)
            ? answer.cards.flatMap((entry) => {
                  const card = cardRead(deps.endpoint, entry);
                  return card ? [card] : [];
              })
            : [];
        const current = store.getState();
        const next = referencesPreserve(current.cards, cards);
        if (next !== current.cards) store.setState({ cards: next }, true);
    };

    const load = (): void => {
        if (disposed || listeners === 0) return;
        if (reading) {
            readAgain = true;
            return;
        }
        reading = true;
        readAgain = false;
        void read()
            .catch((error: unknown) => {
                if (!disposed) deps.onReadFailure?.(happyAgentUserError(error));
            })
            .finally(() => {
                reading = false;
                if (readAgain) load();
            });
    };

    const followStart = (): void => {
        const sync = deps.sync;
        if (!sync || follow || disposed) return;
        const active = new AbortController();
        follow = active;
        void (async () => {
            let greeted = false;
            for await (const input of sync.follow({
                signal: active.signal,
                events: ["home_cards.updated"],
            })) {
                const greeting = !greeted;
                greeted = true;
                // The first read was sent after this subscription was
                // installed; a later reconcile is a reconnection that may
                // have missed a change.
                if (input.kind === "error" || (greeting && input.kind !== "update")) continue;
                load();
            }
        })().catch(() => undefined);
    };

    return {
        get: () => store.getState(),
        subscribe(listener) {
            const unsubscribe = store.subscribe(listener);
            listeners += 1;
            if (listeners === 1) {
                followStart();
                load();
            }
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                listeners -= 1;
                if (listeners > 0) return;
                follow?.abort();
                follow = undefined;
            };
        },
        [Symbol.dispose]() {
            disposed = true;
            follow?.abort();
            follow = undefined;
        },
    };
}

/** Stands in where the server has no home cards, so a view subscribes unconditionally. */
export const happyAgentHomeCardsStoreNone: HappyAgentHomeCardsStore = {
    get: () => EMPTY,
    subscribe: () => () => undefined,
    [Symbol.dispose]: () => undefined,
};
