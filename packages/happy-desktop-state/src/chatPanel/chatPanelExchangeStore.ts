import type {
    ConversationActivityEntry,
    ConversationEntry,
} from "../conversation/conversationEntry.js";
import type { HappyAgentConversationSnapshot } from "../happyAgent/happyAgentWorkspaceStore.js";

/** Something the panel shows change in: read, and told of every change. */
export interface ChatPanelSource<Value> {
    get(): Value;
    subscribe(listener: () => void): () => void;
}

export interface ChatPanelExchangeSnapshot {
    /** The panel shows an exchange below its card; closed, it is the card alone. */
    readonly open: boolean;
    /** The exchange's transcript rows, oldest first; empty while closed. */
    readonly entries: readonly ConversationEntry[];
    /** Counts what the person sent or answered here: each takes them to the newest row. */
    readonly sent: number;
    /**
     * Something in the exchange is answered or opened in the main window:
     * `answer` while it waits on the person, `card` for a card that only does
     * more there.
     */
    readonly elsewhere?: "answer" | "card";
}

export interface ChatPanelExchangeStore {
    get(): ChatPanelExchangeSnapshot;
    subscribe(listener: () => void): () => void;
    /** A message is being sent: the panel opens on it, or keeps what is open and adds it. */
    messageSubmitted(): void;
    /** A question was answered in the panel; what follows it is shown. */
    questionAnswered(): void;
}

const CLOSED: ChatPanelExchangeSnapshot = { open: false, entries: [], sent: 0 };

/**
 * Which part of the conversation the floating chat panel shows. It is a card
 * alone until a message is sent, then that exchange and whatever follows while
 * the panel stays up. Out of sight it goes back to the card, unless a reply is
 * still running, the agent waits on the person, or what it said was not read
 * yet, so it opens as it will stay.
 */
export function chatPanelExchangeStoreCreate(input: {
    /** The conversation once it is read; undefined until then. */
    readonly conversation: ChatPanelSource<HappyAgentConversationSnapshot | undefined>;
    /** Whether the panel is on screen. */
    readonly shown: ChatPanelSource<boolean>;
    /** Whether the server says the conversation holds something the person has not read. */
    readonly unread: ChatPanelSource<boolean>;
    /** Whether a form of the conversation's waits for the person's answer. */
    readonly formPending: ChatPanelSource<boolean>;
    /** Whether a card waits for the person in the main window, or only does more there. */
    readonly cardElsewhere: ChatPanelSource<
        (entry: ConversationActivityEntry) => "answer" | "card" | undefined
    >;
}): ChatPanelExchangeStore & Disposable {
    let snapshot = CLOSED;
    let open = false;
    let sent = 0;
    /** The conversation was read, so what the panel opens on is known. */
    let settled = false;
    /** It was unread before it was read here, which opening the panel on it clears. */
    let unreadBefore = false;
    /**
     * The row before the exchange, or null when nothing is; undefined until
     * known. Held while the exchange is open, so none of its rows leave as
     * more is said or a question further up is answered.
     */
    let before: string | null | undefined;
    const listeners = new Set<() => void>();

    const publish = (): void => {
        const conversation = input.conversation.get();
        const all = conversation?.entries ?? [];
        const cardElsewhere = input.cardElsewhere.get();
        const cardOf = (entry: ConversationEntry) =>
            entry.kind === "agentActivity" ? cardElsewhere(entry) : undefined;
        // What waits may stand above later messages, so all of it is looked at.
        const waitingAt = all.findIndex(
            (entry) => requestPending(entry) || cardOf(entry) === "answer",
        );
        const waiting = waitingAt >= 0 || input.formPending.get();
        const unread = input.unread.get() || (unreadBefore && !settled);
        unreadBefore = unread;
        if (conversation?.ready) {
            if (!input.shown.get() || !settled) open = conversation.running || waiting || unread;
            else open ||= waiting;
            settled = true;
        }
        if (!open) {
            before = undefined;
            if (snapshot === CLOSED) return;
            snapshot = CLOSED;
        } else {
            const from = exchangeStart(all, before);
            const start = waitingAt < 0 ? from : Math.min(from, waitingAt);
            if (conversation?.ready) before = keyBefore(all, start);
            const entries = all.slice(start);
            const cards = entries.map(cardOf);
            const shownElsewhere: ChatPanelExchangeSnapshot["elsewhere"] =
                input.formPending.get() || cards.includes("answer")
                    ? "answer"
                    : cards.includes("card")
                      ? "card"
                      : undefined;
            if (
                snapshot.open &&
                snapshot.sent === sent &&
                snapshot.elsewhere === shownElsewhere &&
                snapshot.entries.length === entries.length &&
                snapshot.entries.every((entry, index) => entry === entries[index])
            )
                return;
            snapshot = {
                open: true,
                entries,
                sent,
                ...(shownElsewhere === undefined ? {} : { elsewhere: shownElsewhere }),
            };
        }
        for (const listener of listeners) listener();
    };
    const unsubscribes = [
        input.conversation.subscribe(publish),
        input.shown.subscribe(publish),
        input.unread.subscribe(publish),
        input.formPending.subscribe(publish),
        input.cardElsewhere.subscribe(publish),
    ];
    publish();
    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
        messageSubmitted() {
            sent += 1;
            if (!open) {
                const all = input.conversation.get()?.entries ?? [];
                before = keyBefore(all, all.length);
                open = true;
            }
            publish();
        },
        questionAnswered() {
            sent += 1;
            publish();
        },
        [Symbol.dispose]() {
            for (const unsubscribe of unsubscribes) unsubscribe();
            listeners.clear();
        },
    };
}

/** Where the exchange starts: after the row named, else at the person's last message. */
function exchangeStart(
    entries: readonly ConversationEntry[],
    before: string | null | undefined,
): number {
    if (before === null) return 0;
    const at = before === undefined ? -1 : entries.findIndex((entry) => entryKey(entry) === before);
    if (at >= 0) return at + 1;
    const persons = entries.map(
        (entry) => entry.kind === "message" && entry.message.sender?.kind === "human",
    );
    return Math.max(0, persons.lastIndexOf(true));
}

/** The key of the row before the one at `index`; null when there is none. */
function keyBefore(entries: readonly ConversationEntry[], index: number): string | null {
    const entry = entries[index - 1];
    return entry === undefined ? null : entryKey(entry);
}

function entryKey(entry: ConversationEntry): string {
    return entry.kind === "message" ? entry.message.id : entry.id;
}

function requestPending(entry: ConversationEntry): boolean {
    return (
        entry.kind === "request" &&
        entry.request.kind === "userInput" &&
        entry.request.status === "pending"
    );
}
