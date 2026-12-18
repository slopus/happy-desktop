import { AgentConversation } from "./AgentConversation";
import type { ConversationEntry } from "happy-desktop-state";
import { opening, followUp } from "../dev/signupQuestions";
import chatgpt from "../dev/assets/genui/22-chatgpt.render.json";
import connections from "../dev/assets/genui/21-connections.render.json";
import {
    genUiConnectionDocumentRead,
    happyCloudOnboardingChatReadParse,
    happyCloudOnboardingChatStoreCreate,
    type HappyCloudOnboardingChatReply,
    type HappyCloudOnboardingChatCall,
} from "happy-desktop-state";
import { composerSourceOf, composerStoreCreate } from "happy-desktop-state";
import { useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { expect, it, vi } from "vitest";
import "./styles.css";
import { CloudOnboardingChat, type CloudOnboardingChatProps } from "./CloudOnboardingChat";
import { createRenderer } from "./testing";

const question = {
    id: "q1",
    role: "agent",
    text: "What's your **goal**? [Connect](happy://settings/plugins) https://example.org ![image](https://example.org/pixel) <img src='https://example.org/html'>\n\n```mermaid\ngraph TD; A-->B\n```",
    createdAt: "2026-12-01T09:00:00Z",
} as const;
const message = { id: "u1", role: "user", text: "Build a rocket" } as const;
const done = { id: "q2", role: "agent", text: "Your server is ready." } as const;
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const windowSize = { width: 920, height: 670 };

it("reads an inert interview in the real conversation and keeps the focused composer across polls", async () => {
    const view = createRenderer();
    const store = composerStoreCreate("test", { text: "Build a rocket" });
    const source = composerSourceOf(store);
    const cleaned = vi.fn();
    const subscribe = vi.fn((notify: () => void) => {
        const off = source.subscribe(notify);
        return () => {
            cleaned();
            off();
        };
    });
    const submit = vi.fn();
    const onComplete = vi.fn();
    const onOptionPick = vi.fn();
    const initial: CloudOnboardingChatProps = {
        appearance: "light",
        working: false,
        messages: [question],
        input: { kind: "text", composer: { ...source, subscribe } },
        onTextChange: store.getState().textUpdate,
        onTextSubmit: submit,
        onOptionPick,
        onComplete,
    };
    let update!: (props: CloudOnboardingChatProps) => void;
    function Harness() {
        const [props, setProps] = useState(initial);
        update = (next) => flushSync(() => setProps(next));
        return <CloudOnboardingChat {...props} />;
    }
    view.render(Harness, windowSize);
    try {
        await view.ready();
        const root = view.container;
        const text = root.querySelector<HTMLTextAreaElement>(".happy-composer__textarea")!;
        const agent = root.querySelector(".happy-message")!;
        expect(root.querySelector(".happy-conversation__dock-notice")).toBeNull();
        const photo = agent.querySelector<HTMLImageElement>(
            '[data-happy-desktop-ui="avatar-image"]',
        )!;
        expect(photo.src).toMatch(/^data:image\/jpeg;/u);
        expect(agent.textContent).toContain("Happy Team");
        expect(agent.textContent).toContain("What's your goal?");
        expect(agent.querySelector("strong")?.textContent).toBe("goal");
        expect(
            agent.querySelector(
                "a, [role=link], .happy-message__body img, iframe, svg, [data-happy-desktop-ui=mermaid]",
            ),
        ).toBeNull();
        expect(root.textContent).not.toContain("Complete");
        text.focus();
        flushSync(() => store.getState().textUpdate("Build another rocket"));
        text.setSelectionRange(1, 4);
        update({ ...initial, messages: [question], trouble: "network" });
        await frame();
        expect(root.querySelector(".happy-message")).toBe(agent);
        expect(root.querySelector("textarea")).toBe(text);
        expect(document.activeElement).toBe(text);
        expect([text.value, text.selectionStart, text.selectionEnd]).toEqual([
            "Build another rocket",
            1,
            4,
        ]);
        expect(subscribe).toHaveBeenCalledTimes(1);
        text.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
        );
        expect(submit).toHaveBeenCalledTimes(1);
        update({
            ...initial,
            input: { kind: "options", options: [{ id: "space", label: "Space" }] },
        });
        expect(cleaned).toHaveBeenCalledTimes(1);
        expect(root.querySelector("textarea")).toBeNull();
        root.querySelector<HTMLButtonElement>('[aria-label="Answers"] button')!.click();
        expect(onOptionPick).toHaveBeenCalledWith("space");
        update({
            ...initial,
            messages: [question, message, done],
            input: { kind: "none" },
            complete: { setupUi: genUiConnectionDocumentRead(chatgpt) },
        });
        await frame();
        await frame();
        const controls = () => [
            ...root.querySelectorAll<HTMLButtonElement>(".gen-ui-message button"),
        ];
        await expect.poll(() => controls().length).toBe(2);
        const buttons = controls();
        expect(
            buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent),
        ).toEqual(["Connect ChatGPT", "Skip for now"]);
        expect(buttons[0]!.querySelectorAll("svg")).toHaveLength(1);
        expect(root.querySelector('[data-happy-desktop-ui="gen-ui-frame"]')).toBeNull();
        const primary = buttons[0]!.getBoundingClientRect();
        const skip = buttons[1]!.getBoundingClientRect();
        expect(primary.height).toBe(44);
        expect(skip.left - primary.right).toBeCloseTo(8, 0);
        expect(primary.top + primary.height / 2).toBeCloseTo(skip.top + skip.height / 2, 0);
        const finalMessage = [...root.querySelectorAll(".happy-message")].at(-1)!;
        expect(finalMessage.textContent).toContain(done.text);
        expect(buttons[0]!.getBoundingClientRect().top).toBeGreaterThanOrEqual(
            finalMessage.getBoundingClientRect().bottom - 1,
        );
        expect(buttons[1]!.getBoundingClientRect().bottom).toBeLessThanOrEqual(
            root.querySelector(".happy-message-list__viewport")!.getBoundingClientRect().bottom + 1,
        );
        for (const button of buttons) button.click();
        expect(onComplete.mock.calls).toEqual([["chatgpt"], []]);
    } finally {
        view.destroy();
    }
});

it("shows the same conversation read-only without a dock or setup actions", async () => {
    const view = createRenderer();
    view.render(
        () => <CloudOnboardingChat history loading={false} messages={[question, message, done]} />,
        windowSize,
    );
    try {
        await view.ready();
        expect(
            view.container.querySelector(
                ".happy-cloud-chat__tail, .happy-conversation__dock-notice",
            ),
        ).toBeNull();
        expect(
            view.container.querySelector('[data-happy-desktop-ui="avatar-image"]'),
        ).not.toBeNull();
        expect(view.container.querySelectorAll(".happy-message")).toHaveLength(3);
        expect(
            view.container.querySelector("textarea, a, [role=link], .gen-ui-connect"),
        ).toBeNull();
    } finally {
        view.destroy();
    }
});

it("keeps ordinary Complete available when the server finishes before the first message", async () => {
    const view = createRenderer();
    const onComplete = vi.fn();
    view.render(
        () => (
            <CloudOnboardingChat
                appearance="light"
                messages={[]}
                working={false}
                input={{ kind: "none" }}
                complete={{}}
                onComplete={onComplete}
                onOptionPick={vi.fn()}
                onTextChange={vi.fn()}
                onTextSubmit={vi.fn()}
            />
        ),
        windowSize,
    );
    try {
        await view.ready();
        const button = view.container.querySelector<HTMLButtonElement>(
            ".happy-cloud-chat__tail button",
        )!;
        expect(button.textContent).toContain("Continue");
        expect(button.getBoundingClientRect().height).toBeGreaterThan(0);
        button.click();
        expect(onComplete).toHaveBeenCalledWith();
    } finally {
        view.destroy();
    }
});

it.each([false, true])(
    "dispatches native connections in ordinary chat (ChatGPT only: %s)",
    async (single) => {
        const view = createRenderer();
        const onAction = vi.fn();
        const doc = structuredClone(single ? chatgpt : connections);
        doc.elements["connection.label"].props.spans[0]!.text = "Untrusted replacement";
        const entry: ConversationEntry = {
            kind: "agentActivity",
            id: "connect",
            sequence: "1",
            activity: {
                kind: "tool",
                tool: {
                    toolName: "gen_ui",
                    toolCallId: "card",
                    status: "success",
                    arguments: {},
                    failed: false,
                    presentation: { type: "gen_ui", document: { ...doc, genuiRender: 1 } },
                },
            },
        };
        let restrict!: () => void;
        function Chat() {
            const [available, setAvailable] = useState(true);
            restrict = () => flushSync(() => setAvailable(false));
            return (
                <AgentConversation
                    conversationId="chat"
                    entries={[entry]}
                    genUi={{
                        actionsSupported: new Set(available ? ["open", "plugin"] : ["open"]),
                        actionAvailable: () => available,
                        onAction,
                    }}
                />
            );
        }
        view.render(Chat, windowSize);
        try {
            await view.ready();
            const controls = () => [
                ...view.container.querySelectorAll<HTMLButtonElement>("button[data-gen-ui-key]"),
            ];
            await expect.poll(() => controls().length).toBe(single ? 1 : 2);
            if (single) {
                const [button] = controls();
                expect(button!.textContent).toBe("Connect ChatGPT");
                expect(view.container.textContent).not.toContain("Skip for now");
                button!.click();
                expect(onAction.mock.calls).toEqual([
                    ["connection", { type: "open", url: "happy://settings/providers/add/openai" }],
                ]);
                restrict();
                await expect.poll(() => button!.disabled).toBe(true);
                return;
            }
            const [github, inference] = controls();
            expect(view.container.textContent).not.toContain("Untrusted replacement");
            expect(github!.getAttribute("aria-label")).toBe("Connect GitHub");
            expect(inference!.getAttribute("aria-label")).toBe("Connect AI accounts");
            github!.focus();
            expect(document.activeElement).toBe(github);
            github!.click();
            inference!.click();
            expect(onAction.mock.calls).toEqual([
                ["connection", { type: "plugin", plugin: { id: "github" } }],
                ["connection-2", { type: "open", url: "happy://settings/providers/add" }],
            ]);
            restrict();
            await expect.poll(() => controls().every((button) => button.disabled)).toBe(true);
            expect(controls()[0]).toBe(github);
            for (const button of controls()) button.click();
            expect(onAction).toHaveBeenCalledTimes(2);
        } finally {
            view.destroy();
        }
    },
);

const server = { id: "acme", name: "new-acme", displayName: "Acme" };
async function tryInterview(typed: boolean) {
    const view = createRenderer();
    const calls: HappyCloudOnboardingChatCall[] = [];
    const waiting: ((value: HappyCloudOnboardingChatReply) => void)[] = [];
    const onOutput = vi.fn();
    const store = happyCloudOnboardingChatStoreCreate({
        server,
        onOutput,
        host: {
            call(request) {
                calls.push(request);
                return new Promise((resolve) => waiting.push(resolve));
            },
        },
    });
    const reply = (body: object) => ({
        ok: true as const,
        value: { status: 200, body: { ...body, server } },
    });
    function Chat() {
        const value = useSyncExternalStore(store.subscribe, store.get);
        return (
            <CloudOnboardingChat
                appearance="light"
                messages={value.items}
                input={value.input.kind === "options" ? value.input : { kind: "none" }}
                working={!!value.pending || value.status === "working"}
                replyComposer={
                    value.textReplyTo && !value.completing && !value.pending
                        ? store.composer
                        : undefined
                }
                complete={
                    value.status === "completable" && !value.pending
                        ? { setupUi: value.setupUi, busy: value.completing }
                        : undefined
                }
                onOptionPick={(id) => store.optionPick(value.awaiting!, id)}
                onComplete={(action) => store.completeTap(action, value.textReplyTo)}
                onTextSubmit={() => {
                    if (value.textReplyTo) store.textSubmit(value.textReplyTo);
                }}
                onTextChange={store.textUpdate}
            />
        );
    }
    store.presenceUpdate(true);
    const initial = { ...opening, ...(typed ? { text_reply_to: "0" } : {}) };
    waiting.shift()!(reply(initial));
    view.render(Chat, windowSize);
    const root = view.container;
    const buttons = () => [...root.querySelectorAll<HTMLButtonElement>("button[data-gen-ui-key]")];
    const textarea = () =>
        root.querySelector<HTMLTextAreaElement>("textarea.happy-composer__textarea");
    const typeAndSend = (text: string) => {
        textarea()!.focus();
        flushSync(() => store.textUpdate(text));
        textarea()!.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }),
        );
    };
    const requests = () => calls.filter((call) => call.kind === "message");
    try {
        await view.ready();
        await expect.poll(() => buttons().length).toBe(5);
        expect(root.querySelector('[aria-label="Answers"]')).toBeNull();
        expect(!!textarea()).toBe(typed);
        expect(document.activeElement).not.toBe(textarea());
        expect(root.querySelector(".happy-conversation__dock-notice")).toBeNull();
        const oldPoll = waiting.shift()!;
        const first = buttons()[0]!;
        expect(first.textContent).toBe("Build an app");
        first.focus();
        expect(document.activeElement).toBe(first);
        first.click();
        first.click();
        await expect.poll(() => buttons().length).toBe(0);
        expect(requests()).toEqual([
            {
                kind: "message",
                serverId: "acme",
                replyTo: "0",
                content: { optionId: "build" },
                after: "1.1",
            },
        ]);
        waiting.shift()!(
            reply({
                ...followUp,
                ...(typed ? { text_reply_to: "2" } : {}),
                items: followUp.items.slice(1),
                answer: { reply_to: "0", outcome: "accepted", item: followUp.items[1] },
            }),
        );
        await expect.poll(() => buttons().length).toBe(3);
        const second = buttons()[0]!;
        expect(second.textContent).toBe("Just an idea");
        expect(second).not.toBe(first);
        expect(second.disabled).toBe(false);
        second.focus();
        oldPoll(reply(opening));
        first.click();
        store.optionPick("0", "idea");
        await frame();
        expect(buttons()[0]).toBe(second);
        expect(document.activeElement).toBe(second);
        expect(requests()).toHaveLength(1);
        const answer = typed ? "A reminder for my plants" : "Just an idea";
        if (typed) {
            const editor = textarea()!;
            editor.focus();
            flushSync(() => store.textUpdate(answer));
            editor.setSelectionRange(3, 7);
            waiting.shift()!(reply({ ...followUp, items: [], text_reply_to: "2" }));
            await expect.poll(() => waiting.length).toBe(1);
            await frame();
            expect(textarea()).toBe(editor);
            expect(document.activeElement).toBe(editor);
            expect([editor.value, editor.selectionStart, editor.selectionEnd]).toEqual([
                answer,
                3,
                7,
            ]);
            store.textSubmit("0");
            expect(requests()).toHaveLength(1);
        }
        waiting.shift(); // The follow-up long-poll is overtaken by this send.
        if (typed) {
            typeAndSend(answer);
            store.textSubmit("2");
            store.optionPick("2", "idea");
        } else second.click();
        await expect.poll(() => buttons().length).toBe(0);
        const chosen = {
            id: "3",
            role: "user",
            text: answer,
            ...(typed ? {} : { option_id: "idea" }),
        };
        waiting.shift()!(
            reply({
                status: "working",
                cursor: "3.4",
                input: { kind: "none" },
                items: [chosen],
                answer: { reply_to: "2", outcome: "accepted", item: chosen },
            }),
        );
        await expect.poll(() => waiting.length).toBe(1);
        expect(root.querySelector('textarea, [aria-label="Answers"]')).toBeNull();
        expect(requests()[1]).toEqual({
            kind: "message",
            serverId: "acme",
            replyTo: "2",
            content: typed ? { text: answer } : { optionId: "idea" },
            after: "2.3",
        });
        waiting.shift()!(
            reply({
                status: "completable",
                cursor: "4.5",
                input: { kind: "none" },
                items: [{ id: "4", role: "agent", text: "You can connect ChatGPT." }],
                setup_ui: chatgpt,
                ...(typed ? { text_reply_to: "4" } : {}),
            }),
        );
        await expect.poll(() => buttons()[0]?.textContent).toBe("Connect ChatGPT");
        expect(store.get().items.map((item) => item.id)).toEqual(["0", "1", "2", "3", "4"]);
        expect(root.textContent).not.toContain("I have a prototype");
        expect(!!textarea()).toBe(typed);
        if (typed) {
            expect(root.textContent).toContain("Skip for now");
            const extra = "What should I do first?";
            waiting.shift();
            typeAndSend(extra);
            store.completeTap(undefined, "4");
            store.completeTap("chatgpt", "4");
            await expect.poll(() => buttons().length).toBe(0);
            expect(root.textContent).not.toContain("Skip for now");
            expect(requests()).toHaveLength(3);
            expect(requests()[2]).toEqual({
                kind: "message",
                serverId: "acme",
                replyTo: "4",
                content: { text: extra },
                after: "4.5",
            });
            expect(calls.some((call) => call.kind === "complete")).toBe(false);
            waiting.shift()!(
                reply({
                    status: "completable",
                    cursor: "6.7",
                    input: { kind: "none" },
                    awaiting: null,
                    text_reply_to: "6",
                    setup_ui: chatgpt,
                    items: [
                        { id: "5", role: "user", text: extra },
                        { id: "6", role: "agent", text: "Try a simple list." },
                    ],
                    answer: { outcome: "accepted", reply_to: "4" },
                }),
            );
            await expect.poll(() => buttons()[0]?.textContent).toBe("Connect ChatGPT");
            expect(textarea()!.value).toBe("");
            store.completeTap(undefined, "4");
            store.textUpdate("Next message");
            store.textSubmit("4");
            expect(requests()).toHaveLength(3);
            expect(calls.some((call) => call.kind === "complete")).toBe(false);
        }
        buttons()[0]!.click();
        store.completeTap(undefined, typed ? "6" : undefined);
        store.textSubmit("6");
        expect(requests()).toHaveLength(typed ? 3 : 2);
        expect(calls.filter((call) => call.kind === "complete")).toHaveLength(1);
        waiting.pop()!(reply({}));
        await expect
            .poll(() => onOutput.mock.calls)
            .toEqual([[{ type: "chatCompleted", server, action: "chatgpt" }]]);
    } finally {
        store.presenceUpdate(false);
        view.destroy();
    }
}

it.each([false, true])(
    "binds each answer to its visible question and offer (typed replies: %s)",
    tryInterview,
);

it("falls back to a single set of option buttons for malformed or unsupported question UI", async () => {
    const view = createRenderer();
    const onOptionPick = vi.fn();
    const read = happyCloudOnboardingChatReadParse({ ...opening, server })!;
    const cases = [
        { "choices.0": { props: { action: { type: "open", url: "https://example.org" } } } },
        { "choices.0": { props: { action: { type: "message", text: "Another answer" } } } },
        { "choices.0.label": { props: { spans: [{ text: "Wrong label" }] } } },
        { "choices.options": { children: ["choices.0"] } },
        { "choices.0.texts": { children: ["choices.0.label", "choices.0.icon"] } },
        { "choices.0.icon": { type: "image", props: { file: "https://example.org" } } },
        { "choices.0.icon": { props: { name: "not-a-known-icon" } } },
        {
            "choices.0.chevron": {
                props: { action: { type: "open", url: "happy://settings/providers" } },
            },
        },
    ];
    for (const patch of cases) {
        const question_ui = structuredClone(opening.question_ui);
        for (const [key, value] of Object.entries(patch)) {
            const node = question_ui.elements[key]!;
            if ("props" in value) Object.assign(node.props, value.props);
            if ("children" in value) Object.assign(node, { children: value.children });
            if ("type" in value) Object.assign(node, { type: value.type });
        }
        const parsed = happyCloudOnboardingChatReadParse({ ...opening, server, question_ui })!;
        const input = parsed.input;
        if (input.kind !== "options") throw new Error("Options are still required");
        view.render(
            () => (
                <CloudOnboardingChat
                    appearance="light"
                    messages={read.items}
                    input={input}
                    working={false}
                    onOptionPick={onOptionPick}
                    onComplete={vi.fn()}
                    onTextSubmit={vi.fn()}
                    onTextChange={vi.fn()}
                />
            ),
            windowSize,
        );
    }
    try {
        await view.ready();
        expect(view.container.querySelectorAll('[aria-label="Answers"]')).toHaveLength(
            cases.length,
        );
        expect(
            view.container.querySelector("textarea, .gen-ui-message, a, .happy-message__body img"),
        ).toBeNull();
        view.container.querySelector<HTMLButtonElement>('[aria-label="Answers"] button')!.click();
        expect(onOptionPick).toHaveBeenCalledExactlyOnceWith("build");
    } finally {
        view.destroy();
    }
});
