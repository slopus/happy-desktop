import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import {
    searchResultSchema,
    type HappyAgentClient,
    type SearchResult,
} from "@slopus/happy-agent-client";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { happyAgentSpaceIdValid } from "../spaces/spaceLink.js";
import type { HappyAgentArtifactId } from "../artifacts/artifactTypes.js";
import type { HappyAgentSync } from "../happyAgentConnection/happyAgentSync.js";
import type { HappyAgentTeamRoster } from "../happyAgentConnection/types.js";
import type {
    HappyAgentGroupId,
    HappyAgentProjectId,
    HappyAgentSessionId,
    HappyAgentWorktreeId,
} from "../happyAgent/happyAgentTypes.js";
import { happyAgentSurfaceTypeProject } from "../surfaces/surfaceProject.js";
import {
    HAPPY_AGENT_SURFACE_CHATS_AND_VAULTS_ENABLED,
    happyAgentSurfaceShown,
    type HappyAgentCalendarEventId,
    type HappyAgentSurfaceId,
    type HappyAgentSurfaceTodoId,
} from "../surfaces/surfaceTypes.js";
import type { HappyAgentVaultItemId } from "../surfaces/surfaceVaultTypes.js";
import type { HappyAgentSearchHit, HappyAgentSearchSnapshot } from "./searchTypes.js";

export interface HappyAgentSearchStore {
    get(): HappyAgentSearchSnapshot;
    /** Subscribing costs nothing; the last listener leaving cancels a search and forgets its answer. */
    subscribe(listener: () => void): () => void;
    /**
     * Asks for what the query finds, a moment after the last keystroke. A
     * search still running for an earlier query is cancelled, so its answer
     * never lands; an empty query asks nothing.
     */
    queryUpdate(query: string): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentSearchDeps {
    readonly client: Pick<HappyAgentClient, "search">;
    readonly spaceRequest?: HappyCloudRequest;
    readonly sync: Pick<HappyAgentSync, "health">;
    /** The team as the connection holds it, whose photos a person found wears. */
    readonly team?: () => HappyAgentTeamRoster;
}

/** How long typing has to pause before the Happy Agent is asked. */
const DEBOUNCE_MS = 120;
/**
 * How many hits one answer asks for. The palette shows one row per chat, and
 * a long chat can match on many of its messages: a Happy Agent that answers
 * with at most three per chat reaches a dozen chats well within this, and one
 * that does not still reaches several.
 */
const LIMIT = 50;
const OFF: HappyAgentSearchSnapshot = { status: "off" };

/**
 * Where a found conversation sits among the others, as a newer Happy Agent states
 * it beside the fields the client package types: the chat that started it and
 * how many of its messages matched. Each is read only when it has its own shape,
 * so an older Happy Agent, which sends neither, leaves both absent.
 */
function conversationFields(result: SearchResult): {
    parentAgentId?: HappyAgentSessionId;
    agentMatchCount?: number;
} {
    const sent = result as { readonly parentAgentId?: unknown; readonly agentMatchCount?: unknown };
    const parent = sent.parentAgentId;
    const count = sent.agentMatchCount;
    return {
        ...(typeof parent === "string" && parent.length > 0
            ? { parentAgentId: parent as HappyAgentSessionId }
            : {}),
        ...(typeof count === "number" && Number.isInteger(count) && count > 0
            ? { agentMatchCount: count }
            : {}),
    };
}

const spaceHit = Type.Object({
    type: Type.Literal("space"),
    key: Type.String({ minLength: 1, maxLength: 256 }),
    rank: Type.Integer({ minimum: 1 }),
    spaceType: Type.Literal("html"),
    spaceId: Type.String(),
    title: Type.String(),
    joined: Type.Boolean(),
    publishedVersion: Type.Union([Type.Null(), Type.Integer({ minimum: 1 })]),
});
type SpaceHit = Static<typeof spaceHit>;
const searchAnswer = Type.Object({ results: Type.Array(Type.Unknown()), partial: Type.Boolean() });

/** The installed protocol client filters out unknown hits. Extend its validator at the
 * wire boundary on servers advertising Spaces, retaining the server's single ranked list. */
async function search(
    deps: HappyAgentSearchDeps,
    query: string,
    signal: AbortSignal,
): Promise<{
    results: readonly (SearchResult | SpaceHit)[];
    partial: boolean;
}> {
    const body = { q: query, limit: LIMIT };
    if (!deps.spaceRequest || !happyAgentHealthCapability(deps.sync.health(), "spaces")) {
        return deps.client.search(body, { signal });
    }
    const answer = await deps.spaceRequest("POST", "v0/search", body, undefined, signal);
    if (!Value.Check(searchAnswer, answer)) throw new Error("Invalid search response");
    return {
        results: answer.results.filter(
            (hit): hit is SearchResult | SpaceHit =>
                Value.Check(searchResultSchema, hit) || Value.Check(spaceHit, hit),
        ),
        partial: answer.partial,
    };
}

/** Whether a result is something the desktop shows at all: no vault items or hidden Surfaces. */
function resultShown(result: SearchResult | SpaceHit): boolean {
    switch (result.type) {
        case "space":
            return happyAgentSpaceIdValid(result.spaceId);
        case "vault_file":
        case "vault_folder":
            return HAPPY_AGENT_SURFACE_CHATS_AND_VAULTS_ENABLED;
        case "surface":
            return happyAgentSurfaceShown(happyAgentSurfaceTypeProject(result.surfaceType));
        default:
            return true;
    }
}

/** One wire result as its product variant; a person takes their photo from the team. */
function hitProject(
    result: SearchResult | SpaceHit,
    photos: ReadonlyMap<string, string | undefined>,
): HappyAgentSearchHit {
    const base = { key: result.key, rank: result.rank };
    switch (result.type) {
        case "vault_file":
            return {
                ...base,
                type: "vault_file",
                surfaceId: result.surfaceId as HappyAgentSurfaceId,
                fileId: result.fileId as HappyAgentVaultItemId,
                name: result.name,
                path: result.path,
                kind: result.kind,
                match: result.match,
                innerPath: result.innerPath,
                line: result.line,
                snippet: result.snippet,
            };
        case "vault_folder":
            return {
                ...base,
                type: "vault_folder",
                surfaceId: result.surfaceId as HappyAgentSurfaceId,
                folderId: result.folderId as HappyAgentVaultItemId,
                name: result.name,
                path: result.path,
                match: result.match,
            };
        case "document":
            return {
                ...base,
                type: "document",
                // Each kept the id it had as a Surface when it became an artifact.
                artifactId: (result.artifactId ?? result.surfaceId) as HappyAgentArtifactId,
                name: result.name,
                match: result.match,
                line: result.line,
                snippet: result.snippet,
            };
        case "todo":
            return {
                ...base,
                type: "todo",
                artifactId: (result.artifactId ?? result.surfaceId) as HappyAgentArtifactId,
                todoId: result.todoId as HappyAgentSurfaceTodoId,
                text: result.text,
                status: result.status,
            };
        case "calendar_event":
            return {
                ...base,
                type: "calendar_event",
                artifactId: (result.artifactId ?? result.surfaceId) as HappyAgentArtifactId,
                eventId: result.eventId as HappyAgentCalendarEventId,
                title: result.title,
                allDay: result.allDay,
                start: result.start,
                match: result.match,
                snippet: result.snippet,
            };
        case "message":
            return {
                ...base,
                type: "message",
                agentId: result.agentId as HappyAgentSessionId,
                messageId: result.messageId,
                role: result.role,
                snippet: result.snippet,
                createdAt: result.createdAt,
                workspaceId: result.workspaceId as HappyAgentGroupId | null,
                projectId: result.projectId as HappyAgentProjectId | null,
                ...conversationFields(result),
            };
        case "user": {
            const imageUrl = photos.get(result.userId);
            return {
                ...base,
                type: "user",
                userId: result.userId,
                name: result.name,
                ...(imageUrl === undefined ? {} : { imageUrl }),
            };
        }
        case "skill":
            return {
                ...base,
                type: "skill",
                skillId: result.skillId,
                name: result.name,
                description: result.description,
            };
        case "space":
            return {
                ...base,
                type: "space",
                spaceId: result.spaceId,
                title: result.title,
                joined: result.joined,
                publishedVersion: result.publishedVersion,
            };
        case "artifact":
            return {
                ...base,
                type: "artifact",
                artifactId: result.artifactId as HappyAgentArtifactId,
                title: result.title,
                artifactType: result.artifactType,
                match: result.match,
                snippet: result.snippet,
            };
        case "surface":
            return {
                ...base,
                type: "surface",
                surfaceId: result.surfaceId as HappyAgentSurfaceId,
                surfaceType: result.surfaceType,
                name: result.name,
            };
        case "agent":
            return {
                ...base,
                type: "agent",
                agentId: result.agentId as HappyAgentSessionId,
                title: result.title,
                kind: result.kind,
                archived: result.archived,
                workspaceId: result.workspaceId as HappyAgentGroupId | null,
                projectId: result.projectId as HappyAgentProjectId | null,
                ...conversationFields(result),
            };
        case "project":
            return {
                ...base,
                type: "project",
                projectId: result.projectId as HappyAgentProjectId,
                name: result.name,
                archived: result.archived,
            };
        case "workspace":
            return {
                ...base,
                type: "workspace",
                workspaceId: result.workspaceId as HappyAgentWorktreeId,
                projectId: result.projectId as HappyAgentProjectId,
                name: result.name,
                archived: result.archived,
            };
    }
}

/**
 * The palette's question to one Happy Agent's search, for the
 * palette's lifetime on screen. Constructing it opens nothing; a query asks,
 * after a short pause, only when the Happy Agent says it has search,
 * and anything else leaves the window's own answer to stand alone.
 */
export function happyAgentSearchStoreCreate(deps: HappyAgentSearchDeps): HappyAgentSearchStore {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentSearchSnapshot = OFF;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let request: AbortController | undefined;
    let disposed = false;

    const set = (next: HappyAgentSearchSnapshot): void => {
        if (next === snapshot) return;
        snapshot = next;
        for (const listener of listeners) listener();
    };

    const cancel = (): void => {
        if (timer !== undefined) clearTimeout(timer);
        timer = undefined;
        request?.abort();
        request = undefined;
    };

    const ask = (query: string): void => {
        timer = undefined;
        const own = new AbortController();
        request = own;
        search(deps, query, own.signal).then(
            (response) => {
                if (own.signal.aborted) return;
                request = undefined;
                const photos = new Map(
                    (deps.team?.().members ?? []).map((member) => [member.id, member.imageUrl]),
                );
                set({
                    status: "ready",
                    query,
                    hits: response.results
                        .filter(resultShown)
                        .map((result) => hitProject(result, photos)),
                    partial: response.partial,
                });
            },
            () => {
                if (own.signal.aborted) return;
                request = undefined;
                set({ status: "failed", query });
            },
        );
    };

    return {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
                if (listeners.size > 0) return;
                cancel();
                snapshot = OFF;
            };
        },
        queryUpdate(value) {
            if (disposed) return;
            const query = value.trim();
            if (snapshot.status !== "off" && snapshot.query === query) return;
            cancel();
            if (query === "" || deps.sync.health()?.capabilities?.search !== true) {
                set(OFF);
                return;
            }
            set({ status: "searching", query });
            timer = setTimeout(() => ask(query), DEBOUNCE_MS);
        },
        [Symbol.dispose]() {
            disposed = true;
            cancel();
            listeners.clear();
        },
    };
}

/** For a connection that has no search: always off. */
export const happyAgentSearchStoreNone: HappyAgentSearchStore = {
    get: () => OFF,
    subscribe: () => () => undefined,
    queryUpdate: () => undefined,
    [Symbol.dispose]: () => undefined,
};
