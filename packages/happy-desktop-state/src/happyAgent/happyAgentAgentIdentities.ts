import { happyAgentEntityTile } from "./happyAgentEntityIcon.js";
import type { HappyAgentEntityIcon, HappyAgentEntityTile } from "./happyAgentTypes.js";
import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import type {
    ConversationAgentFace,
    ConversationAgentIdentity,
} from "../conversation/conversationEntry.js";
import type { ChatElement } from "../happyAgentConnection/index.js";
import { happyAgentBotSubtasks } from "./happyAgentBotSubtasks.js";
import type { HappyAgentSessionListSnapshot } from "./happyAgentSessionListStore.js";
import type { HappyAgentTask } from "./happyAgentTypes.js";
import type { HappyAgentAutomataSnapshot } from "../automata/automatonTypes.js";
import { happyAgentBotSubtaskName, happyAgentTeamProjectIs } from "../teamProjects/teamProject.js";
import { t } from "happy-desktop-i18n";

/**
 * Who an agent is, for a transcript that received a message from it. Happy
 * Agent stamps a message with the sending agent's id and nothing else, and the
 * id stays in the message text because the receiving model replies to it — so
 * naming the sender is the window's job, from what it already lists.
 */
export interface HappyAgentAgentIdentitySource {
    /** What the window knows this agent as, or nothing yet. */
    lookup(agentId: string): ConversationAgentIdentity | undefined;
    /**
     * Asks the host about an agent nothing listed names. The answer arrives
     * through `subscribe`; an agent the host will not show stays unnamed.
     */
    request(agentId: string): void;
    subscribe(listener: () => void): () => void;
}

function tileOf(icon: HappyAgentEntityIcon | undefined): { readonly tile?: HappyAgentEntityTile } {
    const tile = happyAgentEntityTile(icon);
    return tile === undefined ? {} : { tile };
}

/**
 * A task's face, by the same rules as its row: its own icon; in a team its owner's photo,
 * else the owner's own placeholder; a task nobody owns, or every task on a
 * standalone machine, wears the placeholder its own id picks. Once the owner
 * has left the task it is drawn in black and white.
 */
function taskFace(task: HappyAgentTask): ConversationAgentFace {
    if (task.avatar !== undefined)
        return {
            kind: "image",
            url: task.avatar.url,
            ...tileOf(task.avatar.icon),
        };
    const owner = task.owner;
    const left = task.ownerLeftAt === null ? {} : { grayscale: true as const };
    if (owner?.avatar !== undefined) return { kind: "image", url: owner.avatar.url, ...left };
    return { kind: "placeholder", seed: owner?.userId ?? task.id, ...left };
}

/**
 * Every agent the session list names, by agent id: each bot and task by its
 * own name and face, and every other conversation — a subtask, a project's
 * session — by its title and the placeholder its id picks. Bots and tasks
 * come last so they win over a conversation listed under a project too. An
 * automaton's root agent is named as a bot is, by the automaton's name and
 * face.
 */
export function happyAgentAgentIdentitiesIndex(
    list: HappyAgentSessionListSnapshot,
    automata?: HappyAgentAutomataSnapshot,
): ReadonlyMap<string, ConversationAgentIdentity> {
    const index = new Map<string, ConversationAgentIdentity>();
    const titled = (conversation: { readonly id: string; readonly title: string }): void => {
        if (conversation.title.trim().length === 0) return;
        index.set(conversation.id, {
            name: conversation.title,
            face: { kind: "placeholder", seed: conversation.id },
        });
    };
    if (list.projects.type === "ready")
        for (const project of list.projects.value) {
            project.conversations.forEach(titled);
            for (const worktree of project.worktrees) worktree.conversations.forEach(titled);
        }
    for (const subtask of happyAgentBotSubtasks([...list.bots, ...list.taskDirectory]))
        titled({ id: subtask.conversation.id, title: happyAgentBotSubtaskName(subtask) });
    for (const task of list.taskDirectory)
        index.set(task.conversation.id, {
            // A project's own agent is its coordinator; the others there are its people's.
            name: happyAgentTeamProjectIs(task) ? t().shell.teamProject.coordinator : task.name,
            face: taskFace(task),
        });
    for (const bot of list.bots)
        index.set(bot.conversation.id, {
            name: bot.name,
            face:
                bot.avatar === undefined
                    ? { kind: "placeholder", seed: bot.id }
                    : {
                          kind: "image",
                          url: bot.avatar.url,
                          ...tileOf(bot.avatar.icon),
                      },
        });
    for (const automaton of automata?.automata ?? [])
        index.set(automaton.agentId, {
            name: automaton.name,
            face:
                automaton.avatar === null
                    ? { kind: "placeholder", seed: automaton.id }
                    : { kind: "image", url: automaton.avatar.url },
        });
    return index;
}

/**
 * The identity source over one session list, asking the host with `getAgent`
 * for an agent the list does not name. Each agent is asked about once. One the
 * host no longer has is named as deleted; one it refuses otherwise — not
 * visible to this reader, or a failed read — is left unnamed.
 */
export function happyAgentAgentIdentitySourceCreate(deps: {
    readonly client: Pick<HappyAgentClient, "getAgent">;
    readonly list: {
        get(): HappyAgentSessionListSnapshot;
        subscribe(listener: () => void): () => void;
    };
    /** The server's automata, on Happy Cloud: their root agents are named by them. */
    readonly automata?: {
        get(): HappyAgentAutomataSnapshot;
        subscribe(listener: () => void): () => void;
    };
}): HappyAgentAgentIdentitySource {
    let indexedFrom: HappyAgentSessionListSnapshot | undefined;
    let indexedAutomata: HappyAgentAutomataSnapshot | undefined;
    let index: ReadonlyMap<string, ConversationAgentIdentity> = new Map();
    const fetched = new Map<string, ConversationAgentIdentity | null>();
    const listeners = new Set<() => void>();
    const indexed = (): ReadonlyMap<string, ConversationAgentIdentity> => {
        const list = deps.list.get();
        const automata = deps.automata?.get();
        if (list !== indexedFrom || automata !== indexedAutomata) {
            indexedFrom = list;
            indexedAutomata = automata;
            index = happyAgentAgentIdentitiesIndex(list, automata);
        }
        return index;
    };
    const notify = (): void => {
        for (const listener of [...listeners]) listener();
    };
    const listed = (agentId: string): ConversationAgentIdentity | undefined =>
        indexed().get(agentId) ?? fetched.get(agentId) ?? undefined;
    return {
        lookup(agentId) {
            return listed(agentId);
        },
        request(agentId) {
            if (indexed().has(agentId) || fetched.has(agentId)) return;
            // Held as unnamed while asked, so a second request waits on the first.
            fetched.set(agentId, null);
            void deps.client.getAgent(agentId).then(
                ({ agent }) => {
                    const title = agent.title?.trim();
                    if (!title) return;
                    fetched.set(agentId, {
                        name: title,
                        face: { kind: "placeholder", seed: agentId },
                    });
                    notify();
                },
                (error: unknown) => {
                    // A spawned agent can be deleted long before the history
                    // that names it; the row says so instead of showing its id.
                    if (!(error instanceof HappyAgentApiError) || error.status !== 404) return;
                    fetched.set(agentId, {
                        name: t().desktop.agents.deleted,
                        face: { kind: "placeholder", seed: agentId },
                    });
                    notify();
                },
            );
        },
        subscribe(listener) {
            listeners.add(listener);
            const unsubscribeList = deps.list.subscribe(listener);
            const unsubscribeAutomata = deps.automata?.subscribe(listener);
            return () => {
                listeners.delete(listener);
                unsubscribeList();
                unsubscribeAutomata?.();
            };
        },
    };
}

/**
 * The agents the transcript of `ownId` names: those that sent messages into
 * it, other than the reader's own, those its calls made, and those answered.
 */
export function happyAgentTranscriptSenderIds(
    elements: readonly ChatElement[],
    ownId: string,
): ReadonlySet<string> {
    const ids = new Set<string>();
    for (const element of elements) {
        const answered =
            element.kind === "user_message" ? element.replied?.quoted.from.agent : undefined;
        if (answered?.agentId && answered.name === null && answered.agentId !== ownId)
            ids.add(answered.agentId);
        if (element.kind === "inbound_agent_message") ids.add(element.agentId);
        else if (element.kind === "user_message" && element.senderAgent !== undefined)
            ids.add(element.senderAgent.agentId);
        // An agent a call made is named on that call's row.
        else if (
            element.kind === "tool_call" &&
            element.presentation?.kind === "agent_spawn" &&
            element.presentation.agentId !== undefined
        )
            ids.add(element.presentation.agentId);
    }
    return ids;
}
