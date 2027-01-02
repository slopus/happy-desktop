import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";

/*
 * The tasks of a Happy Cloud project: one list everyone in it shares, people
 * and agents alike (happy-cluster's docs/project-tasks.md).
 */

const nullableString = Type.Union([Type.String(), Type.Null()]);
const authorSchema = Type.Object({ userId: nullableString, agentId: nullableString });

const taskSchema = Type.Object({
    id: Type.String(),
    projectId: Type.String(),
    title: Type.String(),
    /** Markdown; empty when it has none. */
    details: Type.String(),
    status: Type.Union([
        Type.Literal("todo"),
        Type.Literal("in_progress"),
        Type.Literal("waiting"),
        Type.Literal("done"),
    ]),
    /** Of a waiting task: on whom, for what, or both. */
    waitingOnUserId: nullableString,
    waitingFor: nullableString,
    priority: Type.Union([
        Type.Literal("urgent"),
        Type.Literal("high"),
        Type.Literal("medium"),
        Type.Literal("low"),
    ]),
    /** How far agents go without a person. Guidance to them, never a permission. */
    autonomy: Type.Union([Type.Literal("ask_first"), Type.Literal("review"), Type.Literal("full")]),
    forUserId: nullableString,
    threadAgentId: nullableString,
    /** Its place in the one list, compared as text. */
    orderKey: Type.String(),
    createdAt: Type.Number(),
    createdBy: authorSchema,
    updatedAt: Type.Number(),
    updatedBy: authorSchema,
    doneAt: Type.Union([Type.Number(), Type.Null()]),
    version: Type.Number(),
});

export type HappyAgentProjectTask = Readonly<Static<typeof taskSchema>>;
export type HappyAgentProjectTaskStatus = HappyAgentProjectTask["status"];
export type HappyAgentProjectTaskPriority = HappyAgentProjectTask["priority"];
export type HappyAgentProjectTaskAutonomy = HappyAgentProjectTask["autonomy"];

/** The longest texts the server takes. */
export const HAPPY_AGENT_PROJECT_TASK_TITLE_MAX = 200;
export const HAPPY_AGENT_PROJECT_TASK_DETAILS_MAX = 5_000;
export const HAPPY_AGENT_PROJECT_TASK_WAITING_FOR_MAX = 200;

/** Every task that is not done, and the last that are. */
export interface TeamProjectTaskList {
    readonly open: readonly HappyAgentProjectTask[];
    readonly done: readonly HappyAgentProjectTask[];
    readonly nextDone: string | null;
}

const listSchema = Type.Object({
    projectTasks: Type.Array(taskSchema),
    done: Type.Array(taskSchema),
    nextDone: nullableString,
});
const doneSchema = Type.Object({ done: Type.Array(taskSchema), nextDone: nullableString });
const answerSchema = Type.Object({ projectTask: taskSchema });
const deletedSchema = Type.Object({ projectId: Type.String(), projectTaskId: Type.String() });

const unsaid = (): Error => new Error("The server did not say the project's tasks.");

export function teamProjectTaskListRead(answer: unknown): TeamProjectTaskList {
    if (!Value.Check(listSchema, answer)) throw unsaid();
    return { open: answer.projectTasks, done: answer.done, nextDone: answer.nextDone };
}

export function teamProjectTaskDoneRead(
    answer: unknown,
): Pick<TeamProjectTaskList, "done" | "nextDone"> {
    if (!Value.Check(doneSchema, answer)) throw unsaid();
    return answer;
}

/** The task an answer, an event or a refusal carries; undefined when it carries none. */
export function teamProjectTaskRead(answer: unknown): HappyAgentProjectTask | undefined {
    return Value.Check(answerSchema, answer) ? answer.projectTask : undefined;
}

/** The task `project.task.deleted` names. */
export function teamProjectTaskDeletedRead(
    payload: unknown,
): { readonly projectId: string; readonly projectTaskId: string } | undefined {
    return Value.Check(deletedSchema, payload) ? payload : undefined;
}
