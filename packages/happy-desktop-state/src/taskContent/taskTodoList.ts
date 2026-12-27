import { HappyAgentApiError, type HappyAgentClient } from "happy-desktop-client";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentTodoListStoreCreate,
    type HappyAgentTodoListDeps,
    type HappyAgentTodoListStore,
} from "../artifacts/artifactTodoListStore.js";
import { taskContentAnswered, taskContentQuery } from "./taskContentRequest.js";

/*
 * A task's todo list: rows with versions of their own over
 * `/v0/todo-lists/{agentId}/todos…`, and `todoList.todo.created` and
 * `todoList.todo.updated` events, whose todos name their list `todoListId`.
 */

/** Whether the server answered that this person may no longer write here. */
function writeLost(error: unknown): boolean {
    return error instanceof HappyAgentApiError && (error.status === 403 || error.status === 404);
}

/** A todo with its list under the name the engine reads. */
function todoNamed(value: unknown): unknown {
    if (typeof value !== "object" || value === null) return value;
    const { todoListId } = value as { readonly todoListId?: unknown };
    return todoListId === undefined ? value : { ...value, surfaceId: todoListId };
}

function todosNamed(body: Record<string, unknown>): Record<string, unknown> {
    return {
        ...body,
        ...("todo" in body ? { todo: todoNamed(body.todo) } : {}),
        ...(Array.isArray(body.todos) ? { todos: body.todos.map(todoNamed) } : {}),
    };
}

/** The routes a task's todo list is read and changed through. */
function todoListClient(deps: {
    readonly request: HappyCloudRequest;
    readonly client: Pick<HappyAgentClient, "endpoint" | "getUsers">;
    /** Told that the reader may no longer read the list. */
    readonly gone: () => void;
    /** Told the words of a todo the server would not take, and why. */
    readonly unsaved: (text: string, error: unknown) => void;
}): HappyAgentTodoListDeps["client"] {
    const { request } = deps;
    const todos = (id: string): string => `v0/todo-lists/${encodeURIComponent(id)}/todos`;
    const todo = (id: string, todoId: string): string =>
        `${todos(id)}/${encodeURIComponent(todoId)}`;
    const read = async (asked: Promise<unknown>): Promise<never> =>
        todosNamed(
            await taskContentAnswered<Record<string, unknown>>(asked, {
                // One todo may be gone while its list is there: only the list's own read says so.
                gone: () => undefined,
                body: todosNamed,
            }),
        ) as never;
    const written = async (asked: Promise<unknown>, text: string | undefined): Promise<never> => {
        try {
            return await read(asked);
        } catch (error) {
            if (text !== undefined && writeLost(error)) deps.unsaved(text, error);
            throw error;
        }
    };
    return {
        get endpoint() {
            return deps.client.endpoint;
        },
        getUsers: (...args) => deps.client.getUsers(...args),
        listTodos: async (id, options = {}) =>
            todosNamed(
                await taskContentAnswered<Record<string, unknown>>(
                    request(
                        "GET",
                        taskContentQuery(todos(id), { scope: options.scope }),
                        undefined,
                        undefined,
                        options.signal,
                    ),
                    deps,
                ),
            ) as never,
        getTodo: (id, todoId, options = {}) =>
            read(request("GET", todo(id, todoId), undefined, undefined, options.signal)),
        createTodo: (id, body, options = {}) =>
            written(request("POST", todos(id), body, undefined, options.signal), body.text),
        updateTodo: (id, todoId, body, options) =>
            written(
                request(
                    "PATCH",
                    todo(id, todoId),
                    body,
                    { "if-match": options.ifMatch },
                    options.signal,
                ),
                body.text,
            ),
        reorderTodo: (id, todoId, body, options) =>
            read(
                request(
                    "POST",
                    `${todo(id, todoId)}/reorder`,
                    body,
                    { "if-match": options.ifMatch },
                    options.signal,
                ),
            ),
        deleteTodo: (id, todoId, options) =>
            read(
                request(
                    "DELETE",
                    todo(id, todoId),
                    options.mutationId === undefined ? {} : { mutationId: options.mutationId },
                    { "if-match": options.ifMatch },
                    options.signal,
                ),
            ),
    };
}

/** One input of the connection, a task's todo list's events named as the engine reads them. */
function inputNamed(input: HappyAgentSyncInput): HappyAgentSyncInput {
    if (input.kind !== "update" || input.update.kind !== "event") return input;
    const event = input.update.event as { readonly type: string; readonly payload: unknown };
    const type =
        event.type === "todoList.todo.created"
            ? "todo.created"
            : event.type === "todoList.todo.updated"
              ? "todo.updated"
              : undefined;
    if (type === undefined) return input;
    return {
        kind: "update",
        update: {
            ...input.update,
            event: {
                ...event,
                type,
                payload: todoNamed(todosNamed(event.payload as Record<string, unknown>)),
            } as unknown as typeof input.update.event,
        },
    };
}

/** The connection with a task's todo lists' events in place of artifacts'. */
function todoListSync(sync: HappyAgentSync): HappyAgentSync {
    return {
        health: () => sync.health(),
        async *follow(options) {
            for await (const input of sync.follow({
                ...options,
                events: options.events.map((type) =>
                    type === "todo.created"
                        ? "todoList.todo.created"
                        : type === "todo.updated"
                          ? "todoList.todo.updated"
                          : type,
                ),
            }))
                yield inputNamed(input);
        },
    };
}

/** The todos of the list the task of `agentId` holds. */
export function taskTodoListStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly client: Pick<HappyAgentClient, "endpoint" | "getUsers">;
    readonly sync: HappyAgentSync;
    readonly agentId: string;
    /** Resolves once the task is made, for one written in before that. */
    readonly created?: Promise<void>;
    readonly gone: () => void;
    readonly unsaved: (text: string, error: unknown) => void;
}): HappyAgentTodoListStore {
    return happyAgentTodoListStoreCreate({
        client: todoListClient(deps),
        sync: todoListSync(deps.sync),
        surfaceId: deps.agentId as HappyAgentTodoListDeps["surfaceId"],
        ...(deps.created === undefined ? {} : { surfaceCreated: deps.created }),
    });
}
