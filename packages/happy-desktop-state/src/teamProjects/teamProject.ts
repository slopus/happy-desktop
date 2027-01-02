import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { t } from "happy-desktop-i18n";
import type { ConversationSummary } from "../conversation/conversationSummary.js";
import { happyAgentBotSubtasks } from "../happyAgent/happyAgentBotSubtasks.js";
import type {
    HappyAgentBotSubtask,
    HappyAgentSessionId,
    HappyAgentTask,
} from "../happyAgent/happyAgentTypes.js";

/*
 * A Happy Cloud project: a task several people work in, each through a main
 * agent of their own, whose own agent is the coordinator. It is unrelated to a
 * local Happy Agent's projects, which are folders on a computer.
 */

const memberSchema = Type.Object({
    userId: Type.String(),
    /** Null until it is first needed. */
    agentId: Type.Union([Type.String(), Type.Null()]),
    joinedAt: Type.Number(),
    /** Whether anything was ever put in that agent's conversation. */
    hasMessages: Type.Boolean(),
});

const projectSchema = Type.Object({
    id: Type.String(),
    taskId: Type.String(),
    ownerUserId: Type.String(),
    private: Type.Boolean(),
    coordinatorAgentId: Type.String(),
    members: Type.Array(memberSchema),
    me: Type.Union([
        Type.Object({ agentId: Type.Union([Type.String(), Type.Null()]) }),
        Type.Null(),
    ]),
    /** Whether it has an Overview; absent from a server without them. */
    overview: Type.Optional(Type.Boolean()),
});

const answerSchema = Type.Object({ project: projectSchema });

/** One person in a project, its owner first and the others by joining. */
export type HappyAgentTeamProjectMember = Readonly<Static<typeof memberSchema>>;

/** A project as its server says it is. */
export type HappyAgentTeamProject = Readonly<
    Omit<Static<typeof projectSchema>, "members"> & {
        members: readonly HappyAgentTeamProjectMember[];
    }
>;

/** What a project route answered. */
export function teamProjectRead(answer: unknown): HappyAgentTeamProject {
    if (!Value.Check(answerSchema, answer)) throw new Error("The server did not say the project.");
    return answer.project;
}

/** Whether a task is a project; its server's flag is asked elsewhere (`happyAgentTaskContentShown`). */
export function happyAgentTeamProjectIs(task: Pick<HappyAgentTask, "about">): boolean {
    return task.about?.kind === "project";
}

/** A project's main agents, as its tree lists them: in no order of its own. */
export function happyAgentTeamProjectAgents(
    task: Pick<HappyAgentTask, "subtasks">,
): readonly HappyAgentBotSubtask[] {
    return task.subtasks.filter((entry) => entry.member === true);
}

/** The main agent one person has in a project, once the tree lists it. */
export function happyAgentTeamProjectAgentOf(
    task: Pick<HappyAgentTask, "subtasks">,
    userId: string | undefined,
): HappyAgentBotSubtask | undefined {
    return userId === undefined
        ? undefined
        : happyAgentTeamProjectAgents(task).find((entry) => entry.actsForUserId === userId);
}

/**
 * Every thread of a project, whoever's agent made it, each holding its own.
 * Its main agents are no threads, and nor is its coordinator, which is the
 * task's own agent.
 */
export function happyAgentTeamProjectThreads(
    task: Pick<HappyAgentTask, "subtasks">,
): readonly HappyAgentBotSubtask[] {
    return task.subtasks.flatMap((entry) => (entry.member === true ? entry.subtasks : [entry]));
}

/** Every conversation of a project: its coordinator's, its main agents' and its threads'. */
export function happyAgentTeamProjectConversations(
    task: Pick<HappyAgentTask, "conversation" | "subtasks">,
): readonly ConversationSummary[] {
    return [task.conversation, ...happyAgentBotSubtasks([task]).map((entry) => entry.conversation)];
}

/**
 * The conversations of a project that wait for an answer of one person: of the
 * agents that act for them, which for its coordinator is the project's owner.
 */
export function happyAgentTeamProjectAsks(
    task: Pick<HappyAgentTask, "conversation" | "subtasks" | "owner">,
    viewerId: string | undefined,
): readonly ConversationSummary[] {
    if (viewerId === undefined) return [];
    return [
        ...(task.owner?.userId === viewerId ? [task.conversation] : []),
        ...happyAgentBotSubtasks([task])
            .filter((entry) => entry.actsForUserId === viewerId)
            .map((entry) => entry.conversation),
    ].filter((conversation) => conversation.activity === "awaitingInput");
}

/**
 * How a project stands for its reader, wherever it is one item: a question
 * that waits for their answer first. Work, and a wait, are their own main
 * agent's alone: what the threads, the coordinator and the other people's
 * agents do, or ask others, is said where each of them is listed.
 */
export function happyAgentTeamProjectActivity(
    task: Pick<HappyAgentTask, "conversation" | "subtasks" | "owner">,
    viewerId: string | undefined,
): ConversationSummary["activity"] {
    return happyAgentTeamProjectAsks(task, viewerId).length > 0
        ? "awaitingInput"
        : (happyAgentTeamProjectAgentOf(task, viewerId)?.conversation.activity ?? "idle");
}

/**
 * What an agent under a root is called where others name it: its title, but a
 * main agent's is its member's own name, so it says it is theirs.
 */
export function happyAgentBotSubtaskName(
    entry: Pick<HappyAgentBotSubtask, "member" | "conversation">,
): string {
    const { title } = entry.conversation;
    return entry.member === true && title.trim().length > 0
        ? t().shell.teamProject.agentOf({ name: title })
        : title;
}

/** Where opening a project goes: the reader's own main agent, or undefined until they have one. */
export function happyAgentTeamProjectOpens(
    task: Pick<HappyAgentTask, "subtasks">,
    viewerId: string | undefined,
): HappyAgentSessionId | undefined {
    return happyAgentTeamProjectAgentOf(task, viewerId)?.conversation.id as
        | HappyAgentSessionId
        | undefined;
}
