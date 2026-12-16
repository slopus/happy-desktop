import type {
    ConversationAuthor,
    ConversationEntry,
    HappyAgentAutomatonChatSnapshot,
    HappyAgentAutomatonMessage,
} from "happy-desktop-state";

/** A person an automaton's chat names: who wrote a message to it. */
export interface HappyAgentAutomatonPerson {
    readonly name: string;
    readonly imageUrl?: string;
}

/** How the automaton itself is pictured on its replies. */
export interface HappyAgentAutomatonAuthorFace {
    readonly id: string;
    readonly name: string;
    readonly imageUrl?: string;
}

/**
 * An automaton's visible messages as transcript rows: a person's message on
 * their name and face, the reader's own on the right, and the automaton's
 * replies on its name and face. The agent's transcript is never among them,
 * so there are no turns, tools, or traces to fold.
 */
export function automatonConversationEntries(
    chat: Pick<HappyAgentAutomatonChatSnapshot, "automatonId" | "messages" | "sending">,
    automaton: HappyAgentAutomatonAuthorFace,
    people: ReadonlyMap<string, HappyAgentAutomatonPerson>,
    viewerId: string | undefined,
): readonly ConversationEntry[] {
    const automatonAuthor: ConversationAuthor = {
        id: `automaton:${automaton.id}`,
        // The seed its own row's placeholder is picked by, so a reply wears the same face.
        userId: automaton.id,
        username: automaton.id,
        kind: "human",
        displayName: automaton.name,
        ...(automaton.imageUrl ? { imageUrl: automaton.imageUrl } : {}),
    };
    const person = (userId: string | null): ConversationAuthor => {
        const known = userId === null ? undefined : people.get(userId);
        return {
            id: userId ?? "someone",
            ...(userId === null ? {} : { userId }),
            username: userId ?? "someone",
            kind: "human",
            displayName: known?.name ?? "Someone",
            ...(known?.imageUrl ? { imageUrl: known.imageUrl } : {}),
        };
    };
    const authorOf = (message: HappyAgentAutomatonMessage): ConversationAuthor =>
        message.author.kind === "automaton" ? automatonAuthor : person(message.author.userId);
    const entries: ConversationEntry[] = chat.messages.map((message, index) => ({
        kind: "message",
        source: "server",
        delivery: "sent",
        message: {
            id: message.id,
            chatId: chat.automatonId,
            sequence: String(index + 1).padStart(8, "0"),
            changePts: message.id,
            createdAt: new Date(message.createdAt).toISOString(),
            sender: authorOf(message),
            text: message.text,
            bodyFormat: "markdown",
            reactions: [],
            attachments: [],
        },
    }));
    const viewer = viewerId === undefined ? undefined : person(viewerId);
    for (const outgoing of chat.sending)
        entries.push({
            kind: "message",
            source: "local",
            delivery: outgoing.delivery,
            message: {
                id: outgoing.id,
                chatId: chat.automatonId,
                sequence: outgoing.id,
                changePts: outgoing.id,
                createdAt: new Date(outgoing.createdAt).toISOString(),
                ...(viewer ? { sender: viewer } : {}),
                text: outgoing.text,
                bodyFormat: "markdown",
                reactions: [],
                attachments: [],
            },
        });
    return entries;
}
