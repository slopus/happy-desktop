import { useState, useSyncExternalStore } from "react";
import {
    composerStoreCreate,
    happyAgentConversationAgentAuthor,
    happyAgentConversationProject,
    happyAgentMessageForwarding,
    happyAgentMessageReplying,
    happyAgentOwnerAuthor,
    type ChatElement,
    type HappyAgentTranscriptDisplay,
    type HappyMessagingForwardedFrom,
    type HappyMessagingForwarding,
    type HappyMessagingQuoted,
    type HappyMessagingReplying,
} from "happy-desktop-state";
import { ConversationDock } from "../../src/ConversationDock";
import { ConversationView } from "../../src/ConversationView";
import { MessageForwardingContext } from "../../src/MessageForwarding";
import { ComponentPage, FullScreenSpecimen } from "../kit";

export const componentNumber = "C-424";

const noop = () => undefined;
const windowSize = { width: 760, height: 620 };
const VIEWER = "u-ada";
const people = new Map([
    ["u-ada", { id: "u-ada", name: "Ada Park", username: "ada" }],
    ["u-remy", { id: "u-remy", name: "Remy Chen", username: "remy" }],
]);
const naming = {
    people,
    viewerId: VIEWER,
    channelNames: new Map(),
    sourceOf: () => () => undefined,
} as unknown as NonNullable<React.ContextType<typeof MessageForwardingContext>>;

const at = (minute: number) => new Date(2026, 11, 22, 9, minute).getTime();
const turn = (runId: string, minute: number) => ({ runId, groupId: runId, createdAt: at(minute) });

function asked(
    runId: string,
    minute: number,
    text: string,
    forwarded?: Extract<ChatElement, { kind: "user_message" }>["forwarded"],
    replied?: { readonly messageId: string; readonly quoted: HappyMessagingQuoted },
): ChatElement {
    return {
        ...turn(runId, minute),
        kind: "user_message",
        id: `${runId}:ask`,
        messageId: `${runId}:ask`,
        delivery: "sent",
        authority: "server",
        identity: null,
        userId: VIEWER,
        text,
        ...(forwarded === undefined ? {} : { forwarded }),
        ...(replied === undefined ? {} : { replied }),
    };
}

function ended(runId: string, minute: number): ChatElement {
    return {
        ...turn(runId, minute),
        kind: "group_end",
        id: `${runId}:end`,
        outcome: "success",
        reason: "completed",
        startedAt: at(minute),
        endedAt: at(minute) + 9000,
        elapsedMs: 9000,
        turnStartedAt: at(minute),
        turnElapsedMs: 9000,
        modelTurn: true,
    };
}

function called(
    runId: string,
    minute: number,
    name: string,
    args: unknown,
    presentation?: Extract<ChatElement, { kind: "tool_call" }>["presentation"],
): ChatElement {
    return {
        ...turn(runId, minute),
        kind: "tool_call",
        id: `${runId}:${name}`,
        messageId: `${runId}:answer`,
        toolCallId: `${runId}:${name}`,
        name,
        arguments: args,
        argumentsComplete: true,
        status: "succeeded",
        ...(presentation === undefined ? {} : { presentation }),
    };
}

function answered(runId: string, minute: number, text: string): ChatElement {
    return {
        ...turn(runId, minute),
        kind: "agent_text",
        id: `${runId}:answer`,
        messageId: `${runId}:answer`,
        text,
        complete: true,
    };
}

const cardDocument = {
    genuiRender: 1,
    compiler: "1.0.0",
    root: "root",
    fallback: "Sidebar review: 3 open, 5 done.",
    elements: {
        root: { type: "box", props: { gap: "blocks" }, children: ["title", "body", "actions"] },
        title: {
            type: "text",
            props: { role: "heading", spans: [{ text: "Sidebar review: 3 open, 5 done" }] },
        },
        body: {
            type: "text",
            props: { role: "body", spans: [{ text: "Badges, the unread pill, hidden chats." }] },
        },
        actions: { type: "box", props: { role: "actions", direction: "row" }, children: ["open"] },
        open: {
            type: "button",
            props: { label: "Open board", action: { type: "message", text: "Open the board" } },
        },
    },
} as unknown as Extract<
    NonNullable<Extract<ChatElement, { kind: "tool_call" }>["presentation"]>,
    { kind: "gen_ui" }
>["document"];

const card = called(
    "review",
    21,
    "gen_ui",
    {},
    { kind: "gen_ui", document: cardDocument, images: [] },
);
const TASK: readonly ChatElement[] = [
    asked("review", 20, "What is still open on the sidebar review?"),
    answered(
        "review",
        21,
        "Three things are still open:\n\n1. **Badges** read heavy next to the date.\n2. The unread pill needs a quieter tint.\n3. Hidden direct messages have no way back yet.",
    ),
    card,
    ended("review", 21),
];

const AUTOMATON: readonly ChatElement[] = [
    asked("release", 30, "Is the build out?"),
    answered("release", 31, "Checking the feed before I answer."),
    called("release", 31, "automaton_reply", {
        text: "Signed and notarized. The preview is live for everyone on the preview channel.",
    }),
    ended("release", 31),
];
const AUTOMATON_IDENTITY = {
    name: "Release watcher",
    face: { kind: "placeholder", seed: "release-watcher" },
} as const;

const botFrom: HappyMessagingForwardedFrom = {
    authorUserId: "u-remy",
    agent: { agentId: null, ownerUserId: "u-remy", name: "Release watcher" },
    createdAt: at(31),
    origin: null,
};
const cardEmbed = { type: "genui", document: cardDocument, media: [] } as const;
/** A task's answer and an automation's, forwarded here with and without a comment. */
const SENT: readonly ChatElement[] = [
    asked("one", 40, "", {
        from: {
            authorUserId: "u-remy",
            agent: { agentId: null, ownerUserId: "u-remy", name: null },
            createdAt: at(21),
            origin: null,
        },
        text: "Three things are still open on the sidebar review.",
        attachments: [],
        files: [],
        embeds: [cardEmbed],
    }),
    answered("one", 41, "I'll take the badges first."),
    ended("one", 41),
    asked("two", 42, "Can you write the announcement?", {
        from: botFrom,
        text: "Signed and notarized. The preview is live for everyone on the preview channel.",
        attachments: [],
        files: [],
        embeds: [],
    }),
];

const attached = (forwarding: HappyMessagingForwarding) =>
    ({ kind: "messageForward", id: forwarding.source.messageId, forwarding }) as const;

const answering = (replying: HappyMessagingReplying) =>
    ({ kind: "messageReply", id: replying.source.messageId, replying }) as const;

const quotedOf = (
    text: string,
    name: string | null,
    embeds: HappyMessagingQuoted["message"]["embeds"] = [],
): HappyMessagingQuoted => ({
    from: {
        authorUserId: VIEWER,
        agent: { agentId: "agent", ownerUserId: VIEWER, name },
        createdAt: at(21),
        origin: null,
    },
    message: { text, attachments: [], embeds },
    files: new Map(),
});
/** The same chats with an answer sent to a message, to a card of no words, and to the reader's own. */
const TASK_REPLIED: readonly ChatElement[] = [
    ...TASK,
    asked("then", 24, "Start with the second one, please.", undefined, {
        messageId: "review:answer",
        quoted: quotedOf(
            "Three things are still open:\n\n1. **Badges** read heavy next to the date.\n2. The unread pill needs a quieter tint.",
            null,
        ),
    }),
    answered("then", 25, "The pill now takes the muted tint in both themes."),
    ended("then", 25),
    asked("card", 26, "Keep this list up to date.", undefined, {
        messageId: "review:answer",
        quoted: quotedOf("", null, [{ type: "genui", text: "Sidebar review: 3 open, 5 done." }]),
    }),
];
const AUTOMATON_REPLIED: readonly ChatElement[] = [
    ...AUTOMATON,
    asked("after", 33, "Great, tell the design channel too.", undefined, {
        messageId: "release:answer",
        quoted: quotedOf(
            "Signed and notarized. The preview is live for everyone on the preview channel.",
            AUTOMATON_IDENTITY.name,
        ),
    }),
    called("after", 34, "automaton_reply", { text: "Posted there with the release notes." }),
    ended("after", 34),
];

/** One agent's chat on its real projection, whose Forward attaches the message right here. */
function Chat(props: {
    id: string;
    elements: readonly ChatElement[];
    display?: HappyAgentTranscriptDisplay;
    /** The message the draft carries as the chat opens. */
    forwarding?: string;
    replying?: string;
}) {
    const display = props.display ?? "full";
    const automaton = display === "automatonReplies";
    const carryOf = (messageId: string) => ({
        agentId: props.id,
        messageId,
        elements: props.elements,
        display,
        who: {
            viewerId: VIEWER,
            userName: (userId: string) => people.get(userId)?.name,
            agent: () => ({
                agentId: null,
                ownerUserId: VIEWER,
                name: automaton ? AUTOMATON_IDENTITY.name : null,
            }),
        },
    });
    const forwardingOf = (messageId: string) => happyAgentMessageForwarding(carryOf(messageId));
    const replyingOf = (messageId: string) => happyAgentMessageReplying(carryOf(messageId));
    const [store] = useState(() => {
        const created = composerStoreCreate(`blueprint-carry-${props.id}`);
        const forwarding = props.forwarding && forwardingOf(props.forwarding);
        if (forwarding) created.getState().attachmentAdd(attached(forwarding));
        const replying = props.replying && replyingOf(props.replying);
        if (replying) created.getState().attachmentAdd(answering(replying));
        return created;
    });
    const composer = useSyncExternalStore(store.subscribe, store.getState, store.getState);
    const author = happyAgentConversationAgentAuthor(automaton ? AUTOMATON_IDENTITY : undefined);
    return (
        <MessageForwardingContext value={naming}>
            <ConversationView
                agentAuthor={author}
                conversationId={props.id}
                dock={
                    <ConversationDock
                        composer={composer}
                        onComposerAttachmentRemove={(id) => store.getState().attachmentRemove(id)}
                        onComposerSend={noop}
                        onComposerValueChange={(value) => store.getState().textUpdate(value)}
                    />
                }
                entries={happyAgentConversationProject({
                    sessionId: props.id,
                    elements: props.elements,
                    display,
                    ...(automaton ? { agent: AUTOMATON_IDENTITY } : {}),
                    expandedGroupIds: new Set(),
                    showReasoning: false,
                    subagents: [],
                    ephemeral: [],
                    pendingUserInputs: [],
                    answeredUserInputs: [],
                })}
                messageForward={{
                    offered: (messageId) => forwardingOf(messageId) !== undefined,
                    onForward: (messageId) => {
                        const forwarding = forwardingOf(messageId);
                        if (forwarding) store.getState().attachmentAdd(attached(forwarding));
                    },
                }}
                messageReply={{
                    offered: (messageId) => replyingOf(messageId) !== undefined,
                    onReply: (messageId) => {
                        const replying = replyingOf(messageId);
                        if (replying) store.getState().attachmentAdd(answering(replying));
                    },
                }}
                onMessageShare={noop}
                onReplyToOpen={noop}
                running={false}
                style={{ flex: "1 1 auto", minHeight: 0 }}
                viewerId={happyAgentOwnerAuthor.id}
            />
        </MessageForwardingContext>
    );
}

/** Answering in an agent's chat, and forwarding out of and into it, on the projection the app draws it with. */
export function AgentChatMessagesPage() {
    return (
        <ComponentPage
            contract="Surface store"
            number={componentNumber}
            summary="Any message of a bot's, task's, or automation's chat can be answered or forwarded, from its own menu or a card's. The message goes over the composer of the chat chosen, and arrives under a line saying whose words it holds; the cards it showed come along to look at."
            title="Replies and forwards in agent chats"
            width={880}
        >
            <FullScreenSpecimen
                detail="Right-click a message or the card: Reply and Forward stand first."
                label="A task's chat"
                number="01"
                screen="agent-forward-task"
                window={windowSize}
            >
                <Chat elements={TASK} id="task" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A message can be attached in the chat it is in as well."
                label="Forwarding, attached"
                number="02"
                screen="agent-forward-bar"
                window={windowSize}
            >
                <Chat elements={TASK} forwarding="review:answer" id="task-bar" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Named for the automation; only what it said to people goes along."
                label="An automation's chat"
                number="03"
                screen="agent-forward-automation"
                window={windowSize}
            >
                <Chat
                    display="automatonReplies"
                    elements={AUTOMATON}
                    forwarding="release:answer"
                    id="automation"
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A forwarded card is only shown. A comment stands after what it is on."
                label="Forwarded messages, sent"
                number="04"
                screen="agent-forward-sent"
                window={{ width: 760, height: 760 }}
            >
                <Chat elements={SENT} id="sent" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Alone it sends nothing: an answer has words or files of its own."
                label="Replying, over the composer"
                number="05"
                screen="agent-reply-bar"
                window={windowSize}
            >
                <Chat elements={TASK} id="reply-bar" replying="review:answer" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="Named for the automation, by what it said to people."
                label="Replying to an automation"
                number="06"
                screen="agent-reply-automation"
                window={windowSize}
            >
                <Chat
                    display="automatonReplies"
                    elements={AUTOMATON}
                    id="reply-automation"
                    replying="release:answer"
                />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="A card of no words is quoted by what it says."
                label="Replies sent to a task"
                number="07"
                screen="agent-replied-task"
                window={{ width: 760, height: 900 }}
            >
                <Chat elements={TASK_REPLIED} id="replied-task" />
            </FullScreenSpecimen>
            <FullScreenSpecimen
                detail="The quote stands above the words, as in a channel."
                label="A reply sent to an automation"
                number="08"
                screen="agent-replied-automation"
                window={windowSize}
            >
                <Chat
                    display="automatonReplies"
                    elements={AUTOMATON_REPLIED}
                    id="replied-automation"
                />
            </FullScreenSpecimen>
        </ComponentPage>
    );
}
