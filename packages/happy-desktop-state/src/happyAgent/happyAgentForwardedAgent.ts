import type { HappyAgentAutomataSnapshot } from "../automata/automatonTypes.js";
import type { HappyMessagingForwardedAgent } from "../messaging/messagingTypes.js";
import { happyAgentSubtaskTree } from "./happyAgentBotSubtasks.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";

/**
 * An agent as its own conversation names it to one answering it: a bot or
 * automaton by its name, whoever may know it, and any other as Happy.
 */
export function happyAgentRepliedAgent(
    agentId: string,
    list: Pick<HappyAgentSessionListSnapshot, "bots" | "taskDirectory">,
    automata: HappyAgentAutomataSnapshot | undefined,
    viewerId: string | undefined,
): HappyMessagingForwardedAgent {
    const name =
        automata?.automata.find((held) => held.agentId === agentId)?.name ??
        list.bots.find((held) => held.conversation.id === agentId)?.name ??
        null;
    return { ...happyAgentForwardedAgent(agentId, list, automata, viewerId), agentId, name };
}

/**
 * An agent as a message forwarded from it names it until the server says: a
 * bot or automaton by its name, any other as Happy, for the person it acts
 * for. Its ID is never passed on, and a task's name never is.
 */
export function happyAgentForwardedAgent(
    agentId: string,
    list: Pick<HappyAgentSessionListSnapshot, "bots" | "taskDirectory">,
    automata: HappyAgentAutomataSnapshot | undefined,
    viewerId: string | undefined,
): HappyMessagingForwardedAgent {
    const automaton = automata?.automata.find((held) => held.agentId === agentId);
    if (automaton !== undefined)
        return {
            agentId: null,
            ownerUserId: automaton.createdByUserId ?? automaton.owner ?? "",
            // Only a name everyone may know goes along.
            name: automaton.audience.kind === "everyone" ? automaton.name : null,
        };
    const bot = list.bots.find((held) => held.conversation.id === agentId);
    if (bot !== undefined)
        return {
            agentId: null,
            ownerUserId: viewerId ?? "",
            // A personal bot is its member's own, so its name stays with them.
            name: bot.kind === "shared" ? bot.name : null,
        };
    const task = list.taskDirectory.find(
        (held) => happyAgentSubtaskTree([held], agentId) !== undefined,
    );
    return {
        agentId: null,
        // A subtask of the reader's own bot acts for the reader.
        ownerUserId: (task === undefined ? viewerId : task.owner?.userId) ?? "",
        name: null,
    };
}
