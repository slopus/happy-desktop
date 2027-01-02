import { useState } from "react";
import { flushSync } from "react-dom";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import type {
    ComposerSnapshot,
    ConversationArrival,
    ConversationAuthor,
    ConversationEntry,
} from "happy-desktop-state";
import "./styles.css";
import { ConversationDock } from "./ConversationDock";
import { ConversationView } from "./ConversationView";
import { createRenderer } from "./testing";

/*
 * A conversation's first message stays in the composer while it is on its way.
 * Once it was taken its row stands where the page was, and the page fades out
 * over it without a node, the caret or anything in it moving.
 */

const reader: ConversationAuthor = {
    id: "first-reader",
    displayName: "You",
    username: "you",
    kind: "human",
};
const TEXT = "Plan the launch";

function row(chatId: string): ConversationEntry {
    return {
        kind: "message",
        source: "server",
        delivery: "sent",
        sentHere: true,
        message: {
            id: `${chatId}-first`,
            chatId,
            sequence: "1",
            changePts: "1",
            sender: reader,
            text: TEXT,
            attachments: [],
            reactions: [],
            createdAt: "2026-10-23T13:27:00.000Z",
        },
    };
}

function renderFirstSend() {
    const view = createRenderer();
    const onSend = vi.fn();
    let hold!: () => void;
    let take!: () => void;
    let open!: (chatId: string) => void;
    function Harness() {
        const [chatId, setChatId] = useState("new");
        const [text, setText] = useState(TEXT);
        const [held, setHeld] = useState(false);
        const [entries, setEntries] = useState<readonly ConversationEntry[]>([]);
        const [arrivals, setArrivals] = useState<ReadonlyMap<string, ConversationArrival>>(
            new Map(),
        );
        hold = () => flushSync(() => setHeld(true));
        take = () =>
            flushSync(() => {
                setHeld(false);
                setText((written) => written.slice(TEXT.length).trimStart());
                setEntries([row(chatId)]);
                setArrivals(new Map([[`${chatId}-first`, { at: performance.now() }]]));
            });
        open = (next) =>
            flushSync(() => {
                setChatId(next);
                setEntries([row(next)]);
                setArrivals(new Map([[`${next}-first`, { at: performance.now() }]]));
            });
        const composer: ComposerSnapshot = {
            scopeId: "first-send",
            agentUserIds: [],
            attachments: [],
            capabilities: { commands: [], mentions: false, shellMode: false },
            focused: false,
            mentionCandidates: [],
            revision: 0,
            submission: held
                ? { status: "pending", revision: 0, held: { text: TEXT, attachmentIds: [] } }
                : { status: "idle" },
            text,
        };
        return (
            <div style={{ height: "700px", width: "880px" }}>
                <ConversationView
                    conversationId={chatId}
                    dock={
                        <ConversationDock
                            composer={composer}
                            onComposerSend={onSend}
                            onComposerValueChange={setText}
                        />
                    }
                    // Its owner has nothing to say of a conversation that began.
                    {...(entries.length === 0
                        ? { emptyContent: <div data-page="">Create a new thread</div> }
                        : {})}
                    entries={entries}
                    messageArrivals={arrivals}
                    viewerId={reader.id}
                />
            </div>
        );
    }
    view.render(() => <Harness />, { width: 880, height: 700 });
    const find = <E extends Element>(selector: string) =>
        document.querySelector<HTMLElement>(selector) as unknown as E | null;
    return {
        onSend,
        hold: () => hold(),
        take: () => take(),
        open: (chatId: string) => open(chatId),
        page: () => find<HTMLElement>("[data-page]"),
        empty: () => find<HTMLElement>('[data-happy-desktop-ui="conversation-empty"]'),
        textarea: () => find<HTMLTextAreaElement>('[data-happy-desktop-ui="composer-textarea"]')!,
        send: () => find<HTMLButtonElement>(".happy-composer__send")!,
        rows: () => document.querySelectorAll('[data-happy-desktop-ui="message"]').length,
    };
}

it("keeps the draft, its caret and the page while the message is on its way, and sends once", async () => {
    const { onSend, hold, page, textarea, send, rows } = renderFirstSend();
    const input = textarea();
    input.focus();
    await userEvent.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledTimes(1);
    const before = input.getBoundingClientRect();
    hold();
    await userEvent.keyboard("{Enter}");
    send().click();
    expect(onSend).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" today");
    expect(input.value).toBe(`${TEXT} today`);
    expect(textarea()).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.getBoundingClientRect().toJSON()).toEqual(before.toJSON());
    expect(send().getAttribute("aria-label")).toBe("Sending");
    expect(page()).not.toBeNull();
    expect(rows()).toBe(0);
});

it("puts the row under the page, which fades where it stood and then goes", async () => {
    const { hold, take, page, empty, textarea, rows } = renderFirstSend();
    const input = textarea();
    input.focus();
    hold();
    await userEvent.keyboard(" and book the room");
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const shown = page()!;
    const before = shown.getBoundingClientRect();
    take();
    // The same node, where it was, in the very commit that brought the row.
    expect(page()).toBe(shown);
    expect(shown.getBoundingClientRect().toJSON()).toEqual(before.toJSON());
    expect(empty()!.inert).toBe(true);
    const fade = empty()!
        .getAnimations()
        .map((animation) => (animation.effect as KeyframeEffect).getKeyframes())
        .flat();
    expect(fade.length).toBeGreaterThan(0);
    for (const frame of fade)
        expect(
            Object.keys(frame).filter(
                (key) => !["offset", "computedOffset", "easing", "composite"].includes(key),
            ),
        ).toEqual(["opacity"]);
    expect(textarea()).toBe(input);
    expect(input.value).toBe("and book the room");
    expect(document.activeElement).toBe(input);
    await vi.waitFor(() => expect(empty()).toBeNull());
    expect(rows()).toBe(1);
});

it("does not fade the page over another conversation", () => {
    const { open, empty } = renderFirstSend();
    open("other");
    expect(empty()).toBeNull();
});
