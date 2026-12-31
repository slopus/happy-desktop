import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import {
    happyAgentSurfaceDocumentStoreCreate,
    type HappyAgentSurfaceDocumentDeps,
    type HappyAgentSurfaceDocumentStore,
} from "../artifacts/artifactDocumentStore.js";
import { taskContentAnswered, taskContentQuery } from "./taskContentRequest.js";
import { taskDocumentUnsavedText } from "./taskDocumentUnsaved.js";

/*
 * A task's document: Yjs updates over `/v0/documents/{agentId}/…` and live
 * `document.update` and `document.presence` frames that name it `documentId`.
 */

/** The routes a task's document is read and written through. */
function documentClient(deps: {
    readonly request: HappyCloudRequest;
    /** Told that the reader may no longer read the document. */
    readonly gone: () => void;
}): HappyAgentSurfaceDocumentDeps["client"] {
    const path = (id: string, part: string): string =>
        `v0/documents/${encodeURIComponent(id)}/${part}`;
    const send = (
        method: string,
        route: string,
        body: unknown,
        signal?: AbortSignal,
    ): Promise<never> =>
        taskContentAnswered<never>(deps.request(method, route, body, undefined, signal), deps);
    // These routes also name a stream. A 404 can mean just that the stream
    // expired, so only a document read may retire the editor. Subscribe is
    // already followed by a state read, even on refusal.
    const streamSend = (
        id: string,
        part: "subscribe" | "unsubscribe" | "presence",
        body: unknown,
        signal?: AbortSignal,
    ): Promise<never> =>
        taskContentAnswered<never>(deps.request("POST", path(id, part), body, undefined, signal), {
            gone() {
                if (part === "subscribe" || signal?.aborted) return;
                const check = taskContentQuery(path(id, "updates"), { limit: "1" });
                void send("GET", check, undefined, signal).catch(() => undefined);
            },
        });
    return {
        // A task's document is always collaborative.
        getHealth: () =>
            Promise.resolve({ capabilities: { collaborativeDocuments: true } }) as Promise<never>,
        getSurfaceDocument: (id, options = {}) =>
            send("GET", path(id, "content"), undefined, options.signal),
        getSurfaceDocumentState: (id, options = {}) =>
            send(
                "GET",
                taskContentQuery(path(id, "state"), {
                    stateVector: options.stateVector,
                    seq: options.seq === undefined ? undefined : String(options.seq),
                }),
                undefined,
                options.signal,
            ),
        sendSurfaceDocumentUpdate: (id, body, options = {}) =>
            send("POST", path(id, "updates"), body, options.signal),
        subscribeSurfaceDocument: (id, body, options = {}) =>
            streamSend(id, "subscribe", body, options.signal),
        unsubscribeSurfaceDocument: (id, body, options = {}) =>
            streamSend(id, "unsubscribe", body, options.signal),
        sendSurfaceDocumentPresence: (id, body, options = {}) =>
            streamSend(id, "presence", body, options.signal),
    };
}

/** The connection, a task's document's frames named as the engine reads them. */
function documentSync(sync: HappyAgentSync): HappyAgentSync {
    return {
        health: () => sync.health(),
        async *follow(options) {
            for await (const input of sync.follow(options)) {
                if (input.kind !== "update" || input.update.kind !== "document") {
                    yield input;
                    continue;
                }
                const { frame } = input.update;
                const documentId = (frame.data as { readonly documentId?: unknown }).documentId;
                yield documentId === undefined
                    ? input
                    : {
                          kind: "update",
                          update: {
                              ...input.update,
                              frame: {
                                  ...frame,
                                  data: { ...frame.data, surfaceId: documentId },
                              } as typeof frame,
                          },
                      };
            }
        },
    };
}

/** The live text of the document the task of `agentId` holds. */
export function taskDocumentStoreCreate(deps: {
    readonly request: HappyCloudRequest;
    readonly sync: HappyAgentSync;
    readonly agentId: string;
    /** Resolves once the task is made, for one written in before that. */
    readonly created?: Promise<void>;
    readonly gone: () => void;
    /** Told the words of changes the server would not take, and why. */
    readonly unsaved: (text: string, error: unknown) => void;
}): HappyAgentSurfaceDocumentStore {
    return happyAgentSurfaceDocumentStoreCreate({
        client: documentClient(deps),
        sync: documentSync(deps.sync),
        surfaceId: deps.agentId as HappyAgentSurfaceDocumentDeps["surfaceId"],
        // A draft is published by its first change, so opening one must make none.
        editsTold: true,
        refused: (updates, error) => deps.unsaved(taskDocumentUnsavedText(updates), error),
        ...(deps.created === undefined ? {} : { surfaceCreated: deps.created }),
    });
}
