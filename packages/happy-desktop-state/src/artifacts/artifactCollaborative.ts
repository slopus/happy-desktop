import type { HappyAgentClient } from "@slopus/happy-agent-client";
import type { HappyAgentSurfaceDocumentDeps } from "../surfaces/surfaceDocumentStore.js";
import type { HappyAgentCalendarDeps } from "../surfaces/surfaceCalendarStore.js";
import type { HappyAgentTodoListDeps } from "../surfaces/surfaceTodoListStore.js";

/*
 * A document, todo list, or calendar artifact keeps the content a Surface of
 * that type kept, read and written with the same bodies under the artifact's
 * own routes, and its events still name it by the id it had as a Surface. So
 * the Surface stores drive it unchanged: each is handed the artifact routes in
 * place of the Surface routes it calls.
 */

/** The artifact routes a todo list artifact is read and changed through. */
export type HappyAgentArtifactTodoClient = Pick<
    HappyAgentClient,
    | "endpoint"
    | "getUsers"
    | "listArtifactTodos"
    | "getArtifactTodo"
    | "createArtifactTodo"
    | "updateArtifactTodo"
    | "reorderArtifactTodo"
    | "deleteArtifactTodo"
>;

/** The artifact routes a document artifact is read and written through. */
export type HappyAgentArtifactDocumentClient = Pick<
    HappyAgentClient,
    | "getHealth"
    | "getArtifactDocument"
    | "getArtifactDocumentState"
    | "sendArtifactDocumentUpdate"
    | "subscribeArtifactDocument"
    | "unsubscribeArtifactDocument"
    | "sendArtifactDocumentPresence"
>;

/** The artifact routes a calendar artifact is read and changed through. */
export type HappyAgentArtifactCalendarClient = Pick<
    HappyAgentClient,
    | "listArtifactCalendarEvents"
    | "createArtifactCalendarEvent"
    | "updateArtifactCalendarEvent"
    | "deleteArtifactCalendarEvent"
>;

export function happyAgentArtifactTodoClient(
    client: HappyAgentArtifactTodoClient,
): HappyAgentTodoListDeps["client"] {
    return {
        get endpoint() {
            return client.endpoint;
        },
        getUsers: (...args) => client.getUsers(...args),
        listTodos: (...args) => client.listArtifactTodos(...args),
        getTodo: (...args) => client.getArtifactTodo(...args),
        createTodo: (...args) => client.createArtifactTodo(...args),
        updateTodo: (...args) => client.updateArtifactTodo(...args),
        reorderTodo: (...args) => client.reorderArtifactTodo(...args),
        deleteTodo: (...args) => client.deleteArtifactTodo(...args),
    };
}

export function happyAgentArtifactDocumentClient(
    client: HappyAgentArtifactDocumentClient,
): HappyAgentSurfaceDocumentDeps["client"] {
    return {
        getHealth: (...args) => client.getHealth(...args),
        getSurfaceDocument: (...args) => client.getArtifactDocument(...args),
        getSurfaceDocumentState: (...args) => client.getArtifactDocumentState(...args),
        sendSurfaceDocumentUpdate: (...args) => client.sendArtifactDocumentUpdate(...args),
        subscribeSurfaceDocument: (...args) => client.subscribeArtifactDocument(...args),
        unsubscribeSurfaceDocument: (...args) => client.unsubscribeArtifactDocument(...args),
        sendSurfaceDocumentPresence: (...args) => client.sendArtifactDocumentPresence(...args),
    };
}

export function happyAgentArtifactCalendarClient(
    client: HappyAgentArtifactCalendarClient,
): HappyAgentCalendarDeps["client"] {
    return {
        listCalendarEvents: (...args) => client.listArtifactCalendarEvents(...args),
        createCalendarEvent: (...args) => client.createArtifactCalendarEvent(...args),
        updateCalendarEvent: (...args) => client.updateArtifactCalendarEvent(...args),
        deleteCalendarEvent: (...args) => client.deleteArtifactCalendarEvent(...args),
    };
}
