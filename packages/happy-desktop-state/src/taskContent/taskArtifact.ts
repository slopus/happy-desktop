import type { HappyAgentClient } from "happy-desktop-client";
import type { HappyAgentArtifactSiteOpening } from "../happyAgent/happyAgentHostServices.js";
import type {
    HappyAgentSync,
    HappyAgentSyncInput,
} from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentArtifactMemoryAccessClient } from "../artifacts/artifactMemoryAccess.js";
import { happyAgentArtifactTypeProject } from "../artifacts/artifactProject.js";
import {
    happyAgentArtifactCollaborative,
    type HappyAgentArtifactAuthor,
} from "../artifacts/artifactTypes.js";
import {
    happyAgentArtifactViewerStoreCreate,
    type HappyAgentArtifactReadClient,
} from "../artifacts/artifactViewerStore.js";

/*
 * A task's artifact: versions and files over `/v0/task-artifacts/{agentId}`,
 * and `taskArtifact.updated` events. It is read by the catalog's viewer, told
 * which artifact it is on: the catalog never answers for one a task holds, nor
 * the other way round, though the two can carry the same ID.
 */

/** The routes of the task's artifact, in place of the catalog's. */
export type HappyAgentTaskArtifactClient = Pick<
    HappyAgentClient,
    | "endpoint"
    | "getTaskArtifact"
    | "listTaskArtifactVersions"
    | "getTaskArtifactVersion"
    | "getTaskArtifactFile"
    | "taskArtifactFileUrl"
    | "taskArtifactPreviewUrl"
>;

function readClient(
    client: HappyAgentTaskArtifactClient,
    unsupported: () => void,
): HappyAgentArtifactReadClient {
    return {
        get endpoint() {
            return client.endpoint;
        },
        getArtifact: async (agentId, options) => {
            const answer = await client.getTaskArtifact(agentId, options);
            const type = happyAgentArtifactTypeProject(answer.artifact.type);
            if (
                type === "unknown" ||
                happyAgentArtifactCollaborative(type) ||
                (answer.artifact.live ?? null) !== null
            )
                unsupported();
            return answer;
        },
        listArtifactVersions: (...args) => client.listTaskArtifactVersions(...args),
        getArtifactVersion: (...args) => client.getTaskArtifactVersion(...args),
        getArtifactFile: (...args) => client.getTaskArtifactFile(...args),
        artifactFileUrl: (...args) => client.taskArtifactFileUrl(...args),
        artifactPreviewUrl: (...args) => client.taskArtifactPreviewUrl(...args),
    };
}

/** One input of the connection as the viewer reads it, or nothing for a catalog artifact's event. */
function inputNamed(input: HappyAgentSyncInput): HappyAgentSyncInput | undefined {
    if (input.kind !== "update" || input.update.kind !== "event") return input;
    const event = input.update.event as { readonly type: string; readonly payload: unknown };
    if (event.type !== "taskArtifact.updated") return undefined;
    const { taskArtifactId, ...payload } = event.payload as Record<string, unknown>;
    return {
        kind: "update",
        update: {
            ...input.update,
            event: {
                ...event,
                type: "artifact.updated",
                payload: { ...payload, artifactId: taskArtifactId },
            } as unknown as typeof input.update.event,
        },
    };
}

/** The connection with tasks' artifacts' events in place of the catalog's. */
function taskArtifactSync(sync: HappyAgentSync): HappyAgentSync {
    return {
        health: () => sync.health(),
        async *follow(options) {
            for await (const input of sync.follow({
                ...options,
                events: ["taskArtifact.updated"],
            })) {
                const named = inputNamed(input);
                if (named !== undefined) yield named;
            }
        },
    };
}

/** What a task's artifact is shown with, besides its routes: the same for every task. */
export interface HappyAgentTaskArtifactHost {
    readonly client: HappyAgentTaskArtifactClient;
    /** Whether this host renders a document of this media type inline. */
    readonly documentInline?: (mimeType: string) => boolean;
    /** Serves an HTML version as a live site of the task's artifact, by the task's agent. */
    readonly siteOpen?: (
        agentId: string,
        version: number,
    ) => Promise<HappyAgentArtifactSiteOpening>;
    /** Where the reader's consent for the app to use memory is kept. */
    readonly memoryAccess?: HappyAgentArtifactMemoryAccessClient;
    /** A person the artifact credits, to be named. */
    readonly personSeen?: (userId: string) => void;
}

/** The viewer, with what its owner tells it. */
export type TaskArtifactViewerStore = ReturnType<typeof happyAgentArtifactViewerStoreCreate>;

/** The artifact the task of `agentId` holds. */
export function taskArtifactViewerStoreCreate(deps: {
    readonly host: HappyAgentTaskArtifactHost;
    readonly sync: HappyAgentSync;
    readonly agentId: string;
    readonly gone: () => void;
    /** It is of a type a task does not hold as far as this app knows. */
    readonly unsupported: () => void;
    /** Someone started looking at it, or the last one stopped. */
    readonly watched: (watched: boolean) => void;
}): TaskArtifactViewerStore {
    const { host } = deps;
    const personSeen = host.personSeen;
    const viewer = happyAgentArtifactViewerStoreCreate({
        client: readClient(host.client, deps.unsupported),
        sync: taskArtifactSync(deps.sync),
        taskAgentId: deps.agentId,
        gone: deps.gone,
        ...(host.documentInline ? { documentInline: host.documentInline } : {}),
        ...(host.siteOpen ? { siteOpen: host.siteOpen } : {}),
        ...(host.memoryAccess ? { memoryAccess: host.memoryAccess } : {}),
        ...(personSeen
            ? {
                  authorsSeen: (authors: readonly (HappyAgentArtifactAuthor | null)[]) => {
                      for (const author of authors)
                          if (author?.kind === "user" && author.userId !== null)
                              personSeen(author.userId);
                  },
              }
            : {}),
    });
    let count = 0;
    return {
        ...viewer,
        subscribe(listener) {
            const unsubscribe = viewer.subscribe(listener);
            if (++count === 1) deps.watched(true);
            let released = false;
            return () => {
                if (released) return;
                released = true;
                unsubscribe();
                if (--count === 0) deps.watched(false);
            };
        },
    };
}
