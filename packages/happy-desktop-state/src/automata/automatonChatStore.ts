import type { MessageMode } from "@slopus/happy-agent-client";
import { HappyCloudRequestRefusal } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentUserError } from "../happyAgent/happyAgentSupport.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import { happyAgentSyncRead } from "../happyAgentConnection/happyAgentSyncRead.js";
import { cuid2Create } from "../utils/cuid2Create.js";
import { automatonFollow } from "./automatonFollow.js";
import type { HappyAgentAutomataApi, HappyAgentAutomatonMessagePage } from "./automatonRead.js";
import type {
    HappyAgentAutomatonChatSnapshot,
    HappyAgentAutomatonChatStore,
    HappyAgentAutomatonId,
    HappyAgentAutomatonMessage,
    HappyAgentAutomatonMessageId,
    HappyAgentAutomatonOutgoingMessage,
} from "./automatonTypes.js";

/** How many messages one read takes. */
const PAGE = 50;
const MESSAGES_NONE: readonly HappyAgentAutomatonMessage[] = [];
const SENDING_NONE: readonly HappyAgentAutomatonOutgoingMessage[] = [];
const noop = () => undefined;

const ordered = (left: HappyAgentAutomatonMessage, right: HappyAgentAutomatonMessage): number =>
    left.createdAt - right.createdAt || (left.id < right.id ? -1 : left.id > right.id ? 1 : 0);

/** The held messages with those read added, in order; each held one keeps its object. */
function messagesMerged(
    held: readonly HappyAgentAutomatonMessage[],
    read: readonly HappyAgentAutomatonMessage[],
): readonly HappyAgentAutomatonMessage[] {
    const ids = new Set(held.map((message) => message.id));
    const added = read.filter((message) => !ids.has(message.id));
    if (added.length === 0) return held;
    return [...held, ...added].sort(ordered);
}

/**
 * One automaton's chat: only the messages people sent it and the replies it
 * sent them, never its transcript. Subscribing reads the newest page and
 * reads it again on each `automaton.message` hint about this automaton. A
 * message the reader sends shows at once under the ones held, is sent with
 * one id on every attempt, and is replaced by the server's copy once it is
 * confirmed, from the send's answer or a read, whichever comes first.
 */
export function automatonChatStoreCreate(deps: {
    readonly api: HappyAgentAutomataApi;
    readonly sync: HappyAgentSync;
    readonly automatonId: HappyAgentAutomatonId;
    /** The model and access a message is sent with: the server's defaults. */
    readonly mode: (signal: AbortSignal) => Promise<MessageMode>;
    readonly now?: () => number;
}): HappyAgentAutomatonChatStore & { [Symbol.dispose](): void } {
    const { api, sync, automatonId } = deps;
    const now = deps.now ?? Date.now;
    const idCreate = cuid2Create(now);
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentAutomatonChatSnapshot = {
        automatonId,
        messages: MESSAGES_NONE,
        sending: SENDING_NONE,
        older: "none",
        loading: true,
        draft: "",
        panelOpen: true,
        failure: null,
    };
    /** The cursor of the page before the oldest message held. */
    let olderCursor: string | null = null;
    let following: AbortController | undefined;
    /** Sends outlive a subscription: what was sent is delivered while the store lives. */
    const lifetime = new AbortController();
    let newestReading: { again: boolean } | undefined;

    const publish = (next: Partial<HappyAgentAutomatonChatSnapshot>): void => {
        const merged = { ...snapshot, ...next };
        if (
            merged.messages === snapshot.messages &&
            merged.sending === snapshot.sending &&
            merged.older === snapshot.older &&
            merged.loading === snapshot.loading &&
            merged.draft === snapshot.draft &&
            merged.panelOpen === snapshot.panelOpen &&
            merged.failure === snapshot.failure
        )
            return;
        snapshot = merged;
        for (const listener of listeners) listener();
    };

    /** Messages the server has: held from now on, and no longer waiting to be confirmed. */
    const confirmed = (
        messages: readonly HappyAgentAutomatonMessage[],
        base: readonly HappyAgentAutomatonMessage[] = snapshot.messages,
    ): Pick<HappyAgentAutomatonChatSnapshot, "messages" | "sending"> => {
        const ids = new Set(messages.map((message) => message.id));
        const sending = snapshot.sending.some((entry) => ids.has(entry.id))
            ? snapshot.sending.filter((entry) => !ids.has(entry.id))
            : snapshot.sending;
        return {
            messages: messagesMerged(base, messages),
            sending: sending.length === 0 ? SENDING_NONE : sending,
        };
    };

    const newestAdopt = (page: HappyAgentAutomatonMessagePage): void => {
        const held = snapshot.messages;
        const ids = new Set(held.map((message) => message.id));
        // A page that does not reach what is held leaves a gap: it starts over from it.
        const overlaps =
            held.length === 0 ||
            page.messages.length === 0 ||
            page.messages.some((message) => ids.has(message.id)) ||
            page.before === null;
        if (!overlaps || held.length === 0) olderCursor = page.before;
        publish({
            ...confirmed(page.messages, overlaps ? held : MESSAGES_NONE),
            older:
                olderCursor === null ? "none" : snapshot.older === "loading" ? "loading" : "more",
            loading: false,
            failure: null,
        });
    };

    const newestRead = (signal: AbortSignal): void => {
        if (newestReading) {
            newestReading.again = true;
            return;
        }
        const entry = { again: false };
        newestReading = entry;
        void happyAgentSyncRead(
            signal,
            () => api.messages(automatonId, { limit: PAGE }, signal),
            (error) => publish({ failure: happyAgentUserError(error) }),
        )
            .then((page) => {
                if (!signal.aborted) newestAdopt(page);
            }, noop)
            .finally(() => {
                newestReading = undefined;
                if (entry.again && !signal.aborted) newestRead(signal);
            });
    };

    const followLoop = async (signal: AbortSignal): Promise<void> => {
        await automatonFollow(sync, signal, {
            reconcile: () => newestRead(signal),
            event(event) {
                if (event.kind === "message" && event.automatonId === automatonId)
                    newestRead(signal);
            },
        });
    };

    const outgoingUpdate = (
        id: HappyAgentAutomatonMessageId,
        delivery: HappyAgentAutomatonOutgoingMessage["delivery"],
    ): void => {
        if (!snapshot.sending.some((entry) => entry.id === id && entry.delivery !== delivery))
            return;
        publish({
            sending: snapshot.sending.map((entry) =>
                entry.id === id ? { ...entry, delivery } : entry,
            ),
        });
    };

    /** Sends one message until the server has it or refuses it, with the same id each time. */
    const send = async (id: HappyAgentAutomatonMessageId, text: string): Promise<void> => {
        const signal = lifetime.signal;
        let delay = 1_000;
        while (!signal.aborted) {
            if (!snapshot.sending.some((entry) => entry.id === id)) return;
            try {
                const mode = await deps.mode(signal);
                const message = await api.messageSend(automatonId, { id, text, mode });
                if (signal.aborted) return;
                publish(confirmed([message]));
                return;
            } catch (error) {
                if (signal.aborted) return;
                if (error instanceof HappyCloudRequestRefusal) {
                    outgoingUpdate(id, "failed");
                    publish({ failure: error });
                    return;
                }
                // Not answered: tried again, with the same id, so it is kept once.
                await new Promise((resolve) => setTimeout(resolve, delay));
                delay = Math.min(delay * 2, 10_000);
            }
        }
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            if (lifetime.signal.aborted) return noop;
            listeners.add(listener);
            if (!following) {
                following = new AbortController();
                void followLoop(following.signal).catch(noop);
            }
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                following?.abort();
                following = undefined;
            };
        },
        draftUpdate(text) {
            if (lifetime.signal.aborted || snapshot.draft === text) return;
            publish({ draft: text });
        },
        draftSubmit() {
            const text = snapshot.draft.trim();
            if (lifetime.signal.aborted || text === "") return;
            const id = idCreate() as HappyAgentAutomatonMessageId;
            publish({
                draft: "",
                sending: [...snapshot.sending, { id, text, createdAt: now(), delivery: "sending" }],
            });
            void send(id, text);
        },
        messageRetry(messageId) {
            const entry = snapshot.sending.find((each) => each.id === messageId);
            if (lifetime.signal.aborted || entry?.delivery !== "failed") return;
            outgoingUpdate(messageId, "sending");
            void send(messageId, entry.text);
        },
        olderLoad() {
            const cursor = olderCursor;
            if (lifetime.signal.aborted || cursor === null || snapshot.older !== "more") return;
            publish({ older: "loading" });
            const signal = lifetime.signal;
            void api.messages(automatonId, { before: cursor, limit: PAGE }, signal).then(
                (page) => {
                    if (signal.aborted) return;
                    olderCursor = page.before;
                    publish({
                        ...confirmed(page.messages),
                        older: page.before === null ? "none" : "more",
                    });
                },
                (error: unknown) => {
                    if (!signal.aborted)
                        publish({ older: "more", failure: happyAgentUserError(error) });
                },
            );
        },
        panelOpenUpdate(open) {
            if (!lifetime.signal.aborted) publish({ panelOpen: open });
        },
        failureDismiss() {
            publish({ failure: null });
        },
        [Symbol.dispose]() {
            lifetime.abort();
            following?.abort();
            following = undefined;
            listeners.clear();
        },
    };
}
