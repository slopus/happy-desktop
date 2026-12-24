import type { ChatElement } from "../happyAgentConnection/index.js";
import type {
    HappyMessagingEmbed,
    HappyMessagingForwardedAgent,
    HappyMessagingForwardedFrom,
    HappyMessagingForwarding,
    HappyMessagingReplying,
} from "../messaging/messagingTypes.js";
import {
    HAPPY_AGENT_AUTOMATON_REPLY_TOOL,
    HAPPY_AGENT_GEN_UI_TOOL,
    inboundAgentText,
    type HappyAgentTranscriptDisplay,
} from "./happyAgentConversationProject.js";
import {
    happyAgentMessageForwardFiles,
    happyAgentToolForwardOf,
    type HappyAgentForwardedFile,
    type HappyAgentToolForward,
} from "./happyAgentToolForward.js";

type UserMessage = Extract<ChatElement, { kind: "user_message" }>;
type ToolCall = Extract<ChatElement, { kind: "tool_call" }>;

/** The people and agents a conversation's messages are from, as the window knows them. */
export interface HappyAgentForwardWho {
    readonly viewerId?: string;
    userName(userId: string): string | undefined;
    agent(agentId: string): HappyMessagingForwardedAgent;
}

/** What a message says: the same rules the server copies it by. */
interface MessageSaid {
    readonly text: string;
    readonly files: readonly HappyAgentForwardedFile[];
    readonly embeds: readonly HappyMessagingEmbed[];
}

/** One message of an agent's conversation, and what is known around it. */
export interface HappyAgentMessageCarry {
    readonly agentId: string;
    readonly messageId: string;
    readonly elements: readonly ChatElement[];
    readonly display: HappyAgentTranscriptDisplay;
    readonly who: HappyAgentForwardWho;
}

/**
 * What forwarding one message of an agent's conversation sends, whoever wrote
 * it. Undefined where Forward is not offered: a message still on its way or
 * being written, a service record, and one with nothing people see in it.
 */
export function happyAgentMessageForwarding(
    input: HappyAgentMessageCarry,
): HappyMessagingForwarding | undefined {
    return messageCarried(input, false);
}

/**
 * What answering one message of an agent's conversation quotes, by the same
 * rules, with `who.agent` naming each agent as this conversation does. An
 * agent's words are final once a call stands after them, so its message can
 * be answered while the call runs or waits for the reader. One that forwards
 * another is quoted by its sender's comment, or else by what it forwards.
 */
export function happyAgentMessageReplying(
    input: HappyAgentMessageCarry,
): HappyMessagingReplying | undefined {
    return messageCarried(input, true);
}

function messageCarried(
    input: HappyAgentMessageCarry,
    answered: boolean,
): HappyMessagingReplying | undefined {
    const { agentId, messageId, elements, who } = input;
    const own = elements.filter(
        (element) => "messageId" in element && element.messageId === messageId,
    );
    const first = own[0];
    if (first === undefined) return undefined;
    let said: MessageSaid;
    let from: HappyMessagingForwardedFrom;
    // Whether the conversation is a task's is the server's to say; it opens alike.
    const place = { type: "agent", agentId, messageId } as const;
    const agentFrom = (writer: string): HappyMessagingForwardedFrom => {
        const agent = who.agent(writer);
        return {
            authorUserId: agent.ownerUserId,
            agent,
            createdAt: first.createdAt,
            origin: null,
            place,
        };
    };
    if (first.kind === "user_message") {
        if (first.authority !== "server") return undefined;
        const sent: UserMessageSaid = answered
            ? { said: userMessageShown(first) }
            : userMessageSaid(first, who);
        said = sent.said;
        from =
            first.senderAgent === undefined
                ? (sent.from ?? {
                      authorUserId: first.userId ?? who.viewerId ?? "",
                      agent: null,
                      createdAt: first.createdAt,
                      origin: null,
                      place,
                  })
                : agentFrom(first.senderAgent.agentId);
    } else if (first.kind === "inbound_agent_message") {
        said = { text: inboundAgentText(first.text, first.agentId), files: [], embeds: [] };
        from = agentFrom(first.agentId);
    } else {
        const worded = answered && own.some((element) => element.kind === "tool_call");
        if (!worded && !messageWritten(elements, first.runId, messageId)) return undefined;
        said = input.display === "automatonReplies" ? automatonSaid(own) : agentSaid(own);
        from = agentFrom(agentId);
    }
    if (said.text.trim() === "" && said.files.length === 0 && said.embeds.length === 0)
        return undefined;
    return {
        source: {
            kind: "agent",
            agentId,
            messageId,
            files: new Map(said.files.map(({ file, url }) => [file.digest, url])),
        },
        message: {
            text: said.text,
            attachments: said.files.map(({ file }) => file),
            embeds: said.embeds,
        },
        from,
    };
}

/**
 * Whether the agent is done with a message. Nothing marks one still being
 * written, so it is done once its run ended or the run went on to another.
 */
function messageWritten(
    elements: readonly ChatElement[],
    runId: string,
    messageId: string,
): boolean {
    let seen = false;
    for (const element of elements) {
        if (element.runId !== runId) continue;
        if (element.kind === "group_end") return true;
        if (!("messageId" in element) || element.messageId === undefined) continue;
        if (element.messageId === messageId) {
            seen = true;
            if (element.kind === "agent_text" && element.complete) return true;
        } else if (seen) return true;
    }
    return false;
}

/** What an agent wrote and showed; its thinking and its other calls stay behind. */
function agentSaid(own: readonly ChatElement[]): MessageSaid {
    return saidOf(
        // A greeting is the service's record rather than the agent's message.
        own.flatMap((element) =>
            element.kind === "agent_text" && !element.greetingStarter ? [element.text] : [],
        ),
        own.flatMap((element) => (element.kind === "tool_call" ? [element] : [])),
    );
}

/**
 * What people read of an automaton's message: what it said with
 * `automaton_reply`, and its cards. The rest of its text is never shown to
 * them, so none of it goes along.
 */
function automatonSaid(own: readonly ChatElement[]): MessageSaid {
    const calls = own.flatMap((element) => (element.kind === "tool_call" ? [element] : []));
    return saidOf(
        calls.flatMap((call) => {
            if (call.name !== HAPPY_AGENT_AUTOMATON_REPLY_TOOL || call.status !== "succeeded")
                return [];
            const { text } = (call.arguments ?? {}) as { readonly text?: unknown };
            return typeof text === "string" ? [text] : [];
        }),
        calls.filter((call) => call.name === HAPPY_AGENT_GEN_UI_TOOL),
    );
}

function saidOf(texts: readonly string[], calls: readonly ToolCall[]): MessageSaid {
    const shown = calls.flatMap((call): readonly HappyAgentToolForward[] => {
        const forward = happyAgentToolForwardOf(call);
        return forward === undefined ? [] : [forward];
    });
    return {
        text: texts.filter((text) => text.trim() !== "").join("\n\n"),
        files: shown.flatMap(({ files }) => files),
        embeds: embedsLast(shown.flatMap(({ embeds }) => embeds)),
    };
}

/** Each artifact and Space once, where it was shown last. */
function embedsLast(embeds: readonly HappyMessagingEmbed[]): readonly HappyMessagingEmbed[] {
    const keyOf = (embed: HappyMessagingEmbed): string | undefined =>
        embed.type === "artifact"
            ? `artifact:${embed.artifactId}`
            : embed.type === "space"
              ? `space:${embed.spaceId}`
              : undefined;
    const last = new Map(embeds.map((embed, index) => [keyOf(embed), index]));
    return embeds.filter((embed, index) => {
        const key = keyOf(embed);
        return key === undefined || last.get(key) === index;
    });
}

interface UserMessageSaid {
    readonly said: MessageSaid;
    /** Whose words they are, when not the sender's. */
    readonly from?: HappyMessagingForwardedFrom;
}

/**
 * What a person sent. One that itself forwards a message, and adds nothing,
 * is that message again; with a comment it is its sender's, quoting it.
 */
function userMessageSaid(element: UserMessage, who: HappyAgentForwardWho): UserMessageSaid {
    const files = happyAgentMessageForwardFiles(element);
    const { forwarded } = element;
    if (forwarded === undefined) return { said: { text: element.text, files, embeds: [] } };
    const held = happyAgentMessageForwardFiles(forwarded);
    const { embeds } = forwarded;
    if (element.text.trim() === "" && files.length === 0)
        return { said: { text: forwarded.text, files: held, embeds }, from: forwarded.from };
    return {
        said: {
            text: forwardQuoted(
                element.text,
                forwarded.text,
                forwardedFromName(forwarded.from, who),
                held.length,
            ),
            files: [...files, ...held],
            embeds,
        },
    };
}

/** What a person's message says to one answering it: their own words, or else what it forwards. */
function userMessageShown(element: UserMessage): MessageSaid {
    const files = happyAgentMessageForwardFiles(element);
    const { forwarded } = element;
    return forwarded !== undefined && element.text.trim() === "" && files.length === 0
        ? {
              text: forwarded.text,
              files: happyAgentMessageForwardFiles(forwarded),
              embeds: forwarded.embeds,
          }
        : { text: element.text, files, embeds: [] };
}

/**
 * A comment and the message it is on as one text, exactly as the server
 * writes it, in English, for the copy on its way to read as the one that
 * arrives. The original's files are always the last ones.
 */
export function forwardQuoted(
    comment: string,
    original: string,
    name: string,
    files: number,
): string {
    const heading = `Forwarded from ${name}${
        files === 0 ? "" : `, with ${String(files)} ${files === 1 ? "file" : "files"}`
    }`;
    const quoted =
        original.trim() === ""
            ? heading
            : `${heading}:\n${original
                  .split("\n")
                  .map((line) => `> ${line}`)
                  .join("\n")}`;
    return comment.trim() === "" ? quoted : `${comment}\n\n${quoted}`;
}

function forwardedFromName(from: HappyMessagingForwardedFrom, who: HappyAgentForwardWho): string {
    if (from.agent === null) return who.userName(from.authorUserId) ?? "Someone";
    if (from.agent.name !== null) return from.agent.name;
    return `Happy (for ${who.userName(from.agent.ownerUserId || from.authorUserId) ?? "Someone"})`;
}
