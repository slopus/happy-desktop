import { formatDate, formatTime, t } from "happy-desktop-i18n";
import { useSyncExternalStore } from "react";
import type {
    HappyMessageReads,
    HappyReceiptsSnapshot,
    HappyReceiptsStore,
} from "happy-desktop-state";
import { MenuButton, type ConversationReceipts } from "happy-desktop-ui";

/*
 * Read receipts (docs/sidebar-folders-mentions-presence.md, 5): ticks after
 * the time of the reader's own messages, who read one on hovering them, and
 * the conversation's own switch in its header.
 */

/** At most this many readers are named on a hover; the rest are counted. */
const READERS_NAMED = 8;
const RECEIPTS_MENU_TOGGLE = "receipts-toggle";

const RECEIPTS_NONE: HappyReceiptsSnapshot = {
    policy: undefined,
    messages: new Map(),
    reads: undefined,
    saving: false,
};
const receiptsNone = () => RECEIPTS_NONE;
const SUBSCRIBE_NONE = () => () => undefined;

/** "2:14 PM" today, "Dec 12, 2:14 PM" before. */
function readTime(at: number): string {
    const day = new Date(at);
    const today = new Date();
    return day.toDateString() === today.toDateString()
        ? formatTime(at)
        : formatDate(at, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

const withTime = (words: string, at: number | null): string =>
    at === null ? words : `${words} · ${readTime(at)}`;

/**
 * What hovering one message's ticks says, a line each: "Read by agent ·
 * 2:13 PM", "Read by Alex · 2:14 PM", "+3 more"; "Sent" while nobody read it.
 * A person whose name is not known yet reads as "Someone" until it is.
 */
export function receiptsReadsLabel(
    reads: HappyMessageReads,
    name: (userId: string) => string | undefined,
): string {
    const lines: string[] = [];
    const words = t().app.receipts;
    if (reads.agent !== null) lines.push(withTime(words.readByAgent, reads.agent.at));
    for (const person of reads.people.slice(0, READERS_NAMED))
        lines.push(
            withTime(words.readBy({ name: name(person.userId) ?? t().app.who.someone }), person.at),
        );
    const more = reads.peopleCount - Math.min(reads.people.length, READERS_NAMED);
    if (more > 0) lines.push(words.more({ count: more }));
    return lines.length === 0 ? words.sent : lines.join("\n");
}

/**
 * The ticks a conversation draws from its receipts: each message's state as
 * the server answered (none where receipts are off), and the hover's words
 * once the message's readers were asked for.
 */
export function conversationReceiptsOf(
    store: HappyReceiptsStore,
    snapshot: HappyReceiptsSnapshot,
    name: (userId: string) => string | undefined,
): ConversationReceipts {
    const enabled = snapshot.policy?.enabled === true;
    const states = new Map<string, "sent" | "agent" | "people">();
    if (enabled) for (const [id, receipt] of snapshot.messages) states.set(id, receipt.state);
    const reads = snapshot.reads;
    return {
        states,
        labelOf: (messageId) => {
            const words = t().app.receipts;
            if (!enabled) return snapshot.policy === undefined ? undefined : words.sent;
            if (reads?.messageId !== messageId || reads.value === undefined) {
                const state = states.get(messageId);
                return state === "agent"
                    ? words.readByAgent
                    : state === "people"
                      ? words.read
                      : words.sent;
            }
            return receiptsReadsLabel(reads.value, name);
        },
        onShown: store.messageShow,
        onOpen: store.messageReadsOpen,
    };
}

/** One conversation's receipts as a view reads them; nothing where the server keeps none. */
export function useReceipts(store: HappyReceiptsStore | undefined): HappyReceiptsSnapshot {
    return useSyncExternalStore(
        store?.subscribe ?? SUBSCRIBE_NONE,
        store?.get ?? receiptsNone,
        store?.get ?? receiptsNone,
    );
}

/**
 * The conversation's "Read receipts" switch in its header, for someone who may
 * change it; nothing for anyone else. Off for the whole server, it says so and
 * cannot be turned on here.
 */
export function ReceiptsSlot(props: { readonly store: HappyReceiptsStore }) {
    const { store } = props;
    const snapshot = useSyncExternalStore(store.subscribe, store.get, store.get);
    const policy = snapshot.policy;
    if (policy === undefined || !policy.canChange) return null;
    const serverOff = policy.conversation && !policy.enabled;
    return (
        <MenuButton
            align="end"
            icon="eye"
            items={[
                {
                    kind: "item",
                    id: RECEIPTS_MENU_TOGGLE,
                    label: t().app.receipts.title,
                    toggle: true,
                    checked: policy.conversation,
                    disabled: snapshot.saving || serverOff,
                    ...(snapshot.failure
                        ? { detail: t().common.state.notSaved }
                        : serverOff
                          ? { detail: t().app.receipts.serverOff }
                          : {}),
                },
            ]}
            label={t().app.receipts.title}
            onOpenChange={(open) => {
                if (!open) store.failureDismiss();
            }}
            onSelect={(id) => {
                if (id === RECEIPTS_MENU_TOGGLE)
                    store.conversationEnabledUpdate(!policy.conversation);
            }}
            overlay
            size="small"
            variant="ghost"
        />
    );
}
