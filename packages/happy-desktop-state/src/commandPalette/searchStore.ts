import type {
    HappyMessagingChannelId,
    HappyMessagingMessageId,
} from "../messaging/messagingTypes.js";
import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import {
    searchResultSchema,
    vaultIdOf,
    type HappyAgentClient,
    type SearchResult,
} from "happy-desktop-client";
import type { HappyCloudRequest } from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentHealthCapability } from "../happyAgentConnection/happyAgentHealthCapability.js";
import { happyAgentSpaceIdValid } from "../spaces/spaceLink.js";
import { happyAgentEntityAvatarProject } from "../happyAgent/happyAgentEntityIcon.js";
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
    HAPPY_AGENT_SURFACE_VAULTS_ENABLED,
    happyAgentSurfaceShown,
    type HappyAgentSurfaceId,
} from "../surfaces/surfaceTypes.js";
import type {
    HappyAgentCalendarEventId,
    HappyAgentSurfaceTodoId,
} from "../artifacts/artifactContentTypes.js";
import type { HappyAgentVaultItemId } from "../vaults/vaultTypes.js";
import type { CommandPaletteScope } from "./commandPaletteStore.js";
import {
    taskArtifactLossesCreate,
    taskArtifactsGone,
    type TaskArtifactHolder,
} from "../taskContent/taskArtifactAccess.js";
import {
    HAPPY_AGENT_SEARCH_PAGE_IDS,
    type HappyAgentSearchHit,
    type HappyAgentSearchPageId,
    type HappyAgentSearchSnapshot,
} from "./searchTypes.js";

export interface HappyAgentSearchStore {
    get(): HappyAgentSearchSnapshot;
    /** Subscribing costs nothing; the last listener leaving cancels a search and forgets its answer. */
    subscribe(listener: () => void): () => void;
    /**
     * Asks for what the query finds, a moment after the last keystroke. A
     * search still running for an earlier query is cancelled, so its answer
     * never lands; an empty query asks nothing. A scope other than
     * everything asks only for its own kinds of thing.
     */
    queryUpdate(query: string, scope?: CommandPaletteScope): void;
    [Symbol.dispose](): void;
}

export interface HappyAgentSearchDeps {
    readonly client: Pick<HappyAgentClient, "search">;
    readonly spaceRequest?: HappyCloudRequest;
    readonly sync: Pick<HappyAgentSync, "health">;
    /** The team as the connection holds it, whose photos a person found wears. */
    readonly team?: () => HappyAgentTeamRoster;
    /** A Happy Cloud server, whose vaults are found as vaults and which has no Surfaces. */
    readonly happyCloud?: boolean;
    /** Where the server serves avatars from, for a project found. */
    readonly endpoint?: string;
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

const hitFields = {
    key: Type.String({ minLength: 1, maxLength: 256 }),
    rank: Type.Integer({ minimum: 1 }),
};
/** The result types `capabilities.searchV2` adds, which the protocol client does not type yet. */
const v2Hit = Type.Union([
    Type.Object({
        ...hitFields,
        type: Type.Literal("task"),
        taskId: Type.String(),
        agentId: Type.String(),
        title: Type.String(),
        joined: Type.Boolean(),
        left: Type.Boolean(),
        archived: Type.Boolean(),
        draft: Type.Boolean(),
        inFolder: Type.Boolean(),
        /** What it holds besides its conversation, as on the task itself. */
        about: Type.Optional(
            Type.Union([
                Type.Null(),
                Type.Object({
                    kind: Type.String(),
                    id: Type.String(),
                    format: Type.Integer(),
                }),
            ]),
        ),
        avatar: Type.Optional(Type.Unknown()),
    }),
    Type.Object({
        ...hitFields,
        type: Type.Literal("bot"),
        botId: Type.String(),
        name: Type.String(),
        username: Type.String(),
        archived: Type.Boolean(),
        agentId: Type.Union([Type.String(), Type.Null()]),
    }),
    Type.Object({
        ...hitFields,
        type: Type.Literal("automaton"),
        automatonId: Type.String(),
        name: Type.String(),
        username: Type.String(),
        archived: Type.Boolean(),
        agentId: Type.String(),
    }),
    Type.Object({
        ...hitFields,
        type: Type.Literal("channel"),
        channelId: Type.String(),
        kind: Type.Union([Type.Literal("channel"), Type.Literal("dm")]),
        name: Type.String(),
        joined: Type.Boolean(),
        archived: Type.Boolean(),
    }),
    // 4.2: what people said in a channel or direct message; an agent's carries channelId null.
    Type.Object({
        ...hitFields,
        type: Type.Literal("message"),
        agentId: Type.Null(),
        channelId: Type.String(),
        messageId: Type.String(),
        authorUserId: Type.Union([Type.String(), Type.Null()]),
        snippet: Type.String(),
        createdAt: Type.Number(),
    }),
]);
type V2Hit = Static<typeof v2Hit>;
type WireHit = SearchResult | SpaceHit | V2Hit;

/**
 * Every type a `searchV2` search asks for by name: naming `task` is what
 * makes tasks come as tasks rather than as their conversations.
 */
const V2_TYPES = [
    "page",
    "vault_file",
    "vault_folder",
    "document",
    "message",
    "todo",
    "calendar_event",
    "artifact",
    "space",
    "vault",
    "agent",
    "user",
    "task",
    "bot",
    "automaton",
    "channel",
] as const;
/**
 * What a `searchV2` search asks for under each narrowed scope, so the answer's
 * whole budget goes to what the reader is looking for. A `message` is either a
 * chat's or a channel's; the palette keeps the ones its scope shows.
 */
const SCOPE_TYPES: Record<
    Exclude<CommandPaletteScope, "everything">,
    readonly (typeof V2_TYPES)[number][]
> = {
    channels: ["channel", "message"],
    people: ["user"],
    agents: ["agent", "task", "bot", "automaton", "message"],
    artifacts: ["artifact", "document", "todo", "calendar_event"],
};
const searchAnswer = Type.Object({ results: Type.Array(Type.Unknown()), partial: Type.Boolean() });

/** The installed protocol client filters out unknown hits. Extend its validator at the
 * wire boundary on servers advertising Spaces, retaining the server's single ranked list. */
async function search(
    deps: HappyAgentSearchDeps,
    query: string,
    scope: CommandPaletteScope,
    signal: AbortSignal,
): Promise<{
    results: readonly WireHit[];
    partial: boolean;
    openable?: boolean;
}> {
    const health = deps.sync.health();
    // Only a search that reads the new types itself names them.
    const v2 = deps.spaceRequest !== undefined && happyAgentHealthCapability(health, "searchV2");
    const types = scope === "everything" ? V2_TYPES : SCOPE_TYPES[scope];
    const body = v2 ? { q: query, limit: LIMIT, types: [...types] } : { q: query, limit: LIMIT };
    const hits = (results: readonly WireHit[]) =>
        deps.happyCloud === true
            ? vaultsStated(results, happyAgentHealthCapability(health, "vaultsApi"))
            : results;
    if (!deps.spaceRequest || (!v2 && !happyAgentHealthCapability(health, "spaces"))) {
        const answer = await deps.client.search(body, { signal });
        return { ...answer, results: hits(answer.results) };
    }
    const answer = await deps.spaceRequest("POST", "v0/search", body, undefined, signal);
    if (!Value.Check(searchAnswer, answer)) throw new Error("Invalid search response");
    return {
        results: hits(
            answer.results.map(workspaceStated).flatMap((hit): WireHit[] => {
                // A Happy Agent's own `project` hits are left out of this answer.
                if (
                    (hit as { readonly type?: unknown }).type !== "project" &&
                    (Value.Check(searchResultSchema, hit) ||
                        Value.Check(spaceHit, hit) ||
                        (v2 && Value.Check(v2Hit, hit)))
                )
                    return [hit as WireHit];
                return [];
            }),
        ),
        partial: answer.partial,
        openable: v2,
    };
}

/**
 * A Happy Cloud server's results with each vault named as one. It may still name a vault as a
 * `surface` with a `vaultId`; one without is a shortcut to something found as itself, so it is left
 * out, as every vault and its files are where the server has no vaults to open (`offered`).
 */
function vaultsStated(results: readonly WireHit[], offered: boolean): readonly WireHit[] {
    const seen = new Set<string>();
    return results.flatMap((hit): readonly WireHit[] => {
        if (hit.type === "vault_file" || hit.type === "vault_folder") return offered ? [hit] : [];
        if (hit.type !== "vault" && hit.type !== "surface") return [hit];
        const vaultId = hit.vaultId;
        if (!offered || vaultId === undefined || seen.has(vaultId)) return [];
        seen.add(vaultId);
        const { rank, name } = hit;
        return [{ type: "vault", key: `vault:${vaultId}`, rank, vaultId, name }];
    });
}

/**
 * Happy Cloud leaves `workspaceId` out of its `agent` and `message` results,
 * where the protocol says `null` for "unknown": stated, so they are read.
 */
function workspaceStated(hit: unknown): unknown {
    if (typeof hit !== "object" || hit === null || "workspaceId" in hit) return hit;
    const type = (hit as { readonly type?: unknown }).type;
    return type === "agent" || type === "message" ? { ...hit, workspaceId: null } : hit;
}

/**
 * Whether a result is something the desktop shows at all: no vault items,
 * hidden Surfaces or pages it does not know.
 */
function resultShown(result: WireHit): boolean {
    switch (result.type) {
        case "page":
            return HAPPY_AGENT_SEARCH_PAGE_IDS.has(result.pageId);
        case "space":
            return happyAgentSpaceIdValid(result.spaceId);
        case "vault_file":
        case "vault_folder":
        case "vault":
            return HAPPY_AGENT_SURFACE_VAULTS_ENABLED;
        case "surface":
            return happyAgentSurfaceShown(happyAgentSurfaceTypeProject(result.surfaceType));
        default:
            return true;
    }
}

/** One wire result as its product variant; a person takes their photo from the team. */
function hitProject(
    result: WireHit,
    photos: ReadonlyMap<string, string | undefined>,
    endpoint: string,
): HappyAgentSearchHit {
    const base = { key: result.key, rank: result.rank };
    switch (result.type) {
        case "page":
            return {
                ...base,
                type: "page",
                // Only a known page is shown at all.
                pageId: result.pageId as HappyAgentSearchPageId,
                name: result.name,
            };
        case "vault_file":
            return {
                ...base,
                type: "vault_file",
                surfaceId: vaultIdOf(result) as HappyAgentSurfaceId,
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
                surfaceId: vaultIdOf(result) as HappyAgentSurfaceId,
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
            if (result.agentId === null)
                return {
                    ...base,
                    type: "channel_message",
                    channelId: result.channelId as HappyMessagingChannelId,
                    messageId: result.messageId as HappyMessagingMessageId,
                    authorUserId: result.authorUserId,
                    snippet: result.snippet,
                    createdAt: result.createdAt,
                };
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
        case "vault":
            return {
                ...base,
                type: "vault",
                surfaceId: result.vaultId as HappyAgentSurfaceId,
                name: result.name,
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
        case "task": {
            const avatar = happyAgentEntityAvatarProject(
                endpoint,
                `/v0/tasks/${encodeURIComponent(result.taskId)}/avatar`,
                result.avatar,
            );
            return {
                ...base,
                type: "task",
                taskId: result.taskId,
                agentId: result.agentId as HappyAgentSessionId,
                title: result.title,
                joined: result.joined,
                left: result.left,
                archived: result.archived,
                draft: result.draft,
                inFolder: result.inFolder,
                ...(result.about ? { about: result.about } : {}),
                ...(avatar === null ? {} : { avatar }),
            };
        }
        case "bot":
            return {
                ...base,
                type: "bot",
                botId: result.botId,
                name: result.name,
                username: result.username,
                archived: result.archived,
                agentId: result.agentId as HappyAgentSessionId | null,
            };
        case "automaton":
            return {
                ...base,
                type: "automaton",
                automatonId: result.automatonId,
                name: result.name,
                username: result.username,
                archived: result.archived,
                agentId: result.agentId as HappyAgentSessionId,
            };
        case "channel":
            return {
                ...base,
                type: "channel",
                channelId: result.channelId,
                kind: result.kind,
                name: result.name,
                joined: result.joined,
                archived: result.archived,
            };
    }
}

/** The agent whose conversation a hit is, or was found in. */
const hitAgent = (hit: HappyAgentSearchHit): string | undefined =>
    hit.type === "task" || hit.type === "agent" || hit.type === "message" ? hit.agentId : undefined;

/**
 * The palette's question to one Happy Agent's search, for the
 * palette's lifetime on screen. Constructing it opens nothing; a query asks,
 * after a short pause, only when the Happy Agent says it has search,
 * and anything else leaves the window's own answer to stand alone.
 */
export function happyAgentSearchStoreCreate(deps: HappyAgentSearchDeps): HappyAgentSearchStore & {
    readonly taskArtifacts: TaskArtifactHolder;
    /** Some tasks may be another's alone now: asks for the words on screen again. */
    reread(): void;
} {
    const listeners = new Set<() => void>();
    let snapshot: HappyAgentSearchSnapshot = OFF;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let request: AbortController | undefined;
    let disposed = false;
    const losses = taskArtifactLossesCreate();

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

    const ask = (query: string, scope: CommandPaletteScope): void => {
        timer = undefined;
        const own = new AbortController();
        request = own;
        const mark = losses.mark();
        search(deps, query, scope, own.signal).then(
            (response) => {
                if (own.signal.aborted) return;
                // It may name one that went and is forgotten by now.
                if (losses.outdated(mark)) {
                    ask(query, scope);
                    return;
                }
                request = undefined;
                const photos = new Map(
                    (deps.team?.().members ?? []).map((member) => [member.id, member.imageUrl]),
                );
                set({
                    status: "ready",
                    query,
                    scope,
                    hits: response.results
                        .filter(resultShown)
                        .map((result) => hitProject(result, photos, deps.endpoint ?? ""))
                        .filter((hit) => {
                            const agentId = hitAgent(hit);
                            return agentId === undefined || !losses.since(mark, agentId);
                        }),
                    partial: response.partial,
                    openable: response.openable === true,
                });
            },
            () => {
                if (own.signal.aborted) return;
                request = undefined;
                set({ status: "failed", query, scope });
            },
        );
    };

    const reread = (): void => {
        if (disposed || snapshot.status !== "ready" || request !== undefined) return;
        ask(snapshot.query, snapshot.scope);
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
        queryUpdate(value, scope = "everything") {
            if (disposed) return;
            const query = value.trim();
            if (
                snapshot.status !== "off" &&
                snapshot.status !== "failed" &&
                snapshot.query === query &&
                snapshot.scope === scope
            )
                return;
            cancel();
            if (query === "" || deps.sync.health()?.capabilities?.search !== true) {
                set(OFF);
                return;
            }
            set({ status: "searching", query, scope });
            timer = setTimeout(() => ask(query, scope), DEBOUNCE_MS);
        },
        reread,
        taskArtifacts: {
            held: () =>
                snapshot.status !== "ready"
                    ? []
                    : snapshot.hits.flatMap((hit) =>
                          hit.type === "task" && hit.about?.kind === "artifact"
                              ? [hit.agentId]
                              : [],
                      ),
            judged(verdicts) {
                const gone = new Set(taskArtifactsGone(verdicts));
                if (disposed || gone.size === 0) return;
                for (const agentId of gone) losses.lost(agentId);
                if (snapshot.status !== "ready") return;
                const hits = snapshot.hits.filter((hit) => !gone.has(hitAgent(hit) ?? ""));
                if (hits.length < snapshot.hits.length) set({ ...snapshot, hits });
            },
            // A search answers with what the reader may read; one that fails has no hits.
            withheld(agentIds) {
                if (
                    snapshot.status === "ready" &&
                    snapshot.hits.some((hit) => agentIds.has(hitAgent(hit) ?? ""))
                )
                    reread();
            },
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
