import type {
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "../activities/activityTypes.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentEntityAvatarProject } from "../happyAgent/happyAgentEntityIcon.js";
import type { HappyAgentThinkingLevel } from "../happyAgent/happyAgentTypes.js";
import type {
    HappyAgentAutomaton,
    HappyAgentAutomatonAudience,
    HappyAgentAutomatonId,
    HappyAgentAutomatonModel,
    HappyAgentAutomatonStatus,
} from "./automatonTypes.js";

/*
 * Automata (happy-cluster, API.md "Automata"). The published
 * `happy-desktop-client` names neither the routes nor the
 * `automaton.*` events yet, so this file is the one place their wire shape
 * is read. Everything past it is the typed `HappyAgentAutomaton`.
 *
 * An automaton's chat is its root agent's own conversation, read and written
 * through the ordinary agent routes like any other; nothing here reads it.
 */

/**
 * The SSE events about automata. Each is a hint: what it names is read
 * again, and one the reader may no longer see answers that read with a `404`.
 */
export const HAPPY_AGENT_AUTOMATON_EVENTS = [
    "automaton.created",
    "automaton.updated",
    "automaton.archived",
    "automaton.unarchived",
    "automaton.status",
    "automaton.shown",
    "automaton.hidden",
] as const;

export type HappyAgentAutomatonEventType = (typeof HAPPY_AGENT_AUTOMATON_EVENTS)[number];

/** What an `automaton.*` event names, before what it names is read again. */
export interface HappyAgentAutomatonEvent {
    readonly automatonId: HappyAgentAutomatonId;
}

const STATES: ReadonlySet<string> = new Set<HappyAgentActivityState>([
    "ongoing",
    "paused",
    "blocked",
    "completed",
]);
const OUTCOMES: ReadonlySet<string> = new Set<HappyAgentActivityOutcome>([
    "success",
    "failure",
    "canceled",
]);

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

const isString = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number =>
    typeof value === "number" && Number.isFinite(value);
const stringOrNull = (value: unknown): string | null => (isString(value) ? value : null);

const CUID2 = /^[a-z][a-z0-9]{1,31}$/;

/** An automaton id, or undefined when the value is not one. */
export function happyAgentAutomatonIdRead(value: unknown): HappyAgentAutomatonId | undefined {
    return isString(value) && CUID2.test(value) ? (value as HappyAgentAutomatonId) : undefined;
}

function pillRead(value: unknown): HappyAgentActivityStatus | null {
    const status = recordOf(value);
    if (!status) return null;
    const label = isString(status.label) && status.label !== "" ? status.label : undefined;
    const icon = isString(status.icon) && status.icon !== "" ? status.icon : undefined;
    if (label === undefined && icon === undefined) return null;
    return {
        ...(label === undefined ? {} : { label }),
        ...(icon === undefined ? {} : { icon }),
    };
}

function statusRead(value: unknown): HappyAgentAutomatonStatus | undefined {
    const status = recordOf(value);
    if (
        !status ||
        !isString(status.state) ||
        !STATES.has(status.state) ||
        !isString(status.title) ||
        !isString(status.summary) ||
        !isNumber(status.updatedAt)
    )
        return undefined;
    const state = status.state as HappyAgentActivityState;
    const outcome =
        isString(status.outcome) && OUTCOMES.has(status.outcome)
            ? (status.outcome as HappyAgentActivityOutcome)
            : null;
    // Completed and an outcome come together, as an activity's do.
    if ((state === "completed") !== (outcome !== null)) return undefined;
    return {
        state,
        outcome,
        title: status.title,
        summary: status.summary,
        status: pillRead(status.status),
        updatedAt: status.updatedAt,
        agentId: stringOrNull(status.agentId),
    };
}

/** Who made it: a user id, or a user named by one. */
function modelRead(value: unknown): HappyAgentAutomatonModel | undefined {
    const model = recordOf(value);
    if (
        !model ||
        !isString(model.providerId) ||
        !isString(model.modelId) ||
        !isString(model.effort)
    )
        return undefined;
    return {
        providerId: model.providerId,
        modelId: model.modelId,
        // One this client has no label for, such as a custom endpoint's `auto`, is kept as it is.
        effort: model.effort as HappyAgentThinkingLevel,
        serviceTier: isString(model.serviceTier) ? model.serviceTier : null,
    };
}

function userIdRead(value: unknown): string | null {
    if (isString(value)) return value;
    const id = recordOf(value)?.id;
    return isString(id) ? id : null;
}

const AUDIENCE_EVERYONE: HappyAgentAutomatonAudience = { kind: "everyone" };

/**
 * Who may see it. A server from before private automata sends none, and
 * everyone on it sees every automaton.
 */
function audienceRead(value: unknown): HappyAgentAutomatonAudience {
    const audience = recordOf(value);
    if (audience?.kind !== "users" || !Array.isArray(audience.userIds)) return AUDIENCE_EVERYONE;
    return { kind: "users", userIds: audience.userIds.filter(isString) };
}

/** The ids of an agent's subtasks, as the automaton embeds its agent. */
function subtaskIdsRead(agent: Record<string, unknown>): readonly string[] {
    const subtasks = agent.subtasks;
    if (!Array.isArray(subtasks)) return [];
    return subtasks.flatMap((subtask) => {
        const id = recordOf(subtask)?.id;
        return isString(id) ? [id] : [];
    });
}

/** An automaton, or undefined when the value is not one. */
export function happyAgentAutomatonRead(
    endpoint: string,
    value: unknown,
): HappyAgentAutomaton | undefined {
    const automaton = recordOf(value);
    const id = happyAgentAutomatonIdRead(automaton?.id);
    const agent = recordOf(automaton?.agent);
    const status = statusRead(automaton?.status);
    const model = modelRead(automaton?.model);
    if (
        !automaton ||
        !id ||
        !agent ||
        !status ||
        !model ||
        !isString(automaton.name) ||
        !isString(automaton.username) ||
        !isString(automaton.agentId) ||
        !isString(automaton.version) ||
        !isNumber(automaton.createdAt) ||
        !isNumber(automaton.updatedAt)
    )
        return undefined;
    return {
        id,
        name: automaton.name,
        username: automaton.username,
        avatar: happyAgentEntityAvatarProject(
            endpoint,
            `/v0/automata/${encodeURIComponent(id)}/avatar`,
            automaton.avatar,
        ),
        ...(typeof automaton.canEdit === "boolean" ? { canEdit: automaton.canEdit } : {}),
        ...(typeof automaton.canRename === "boolean" ? { canRename: automaton.canRename } : {}),
        agentId: automaton.agentId,
        subtaskIds: subtaskIdsRead(agent),
        createdByUserId: userIdRead(automaton.createdByUser),
        owner: userIdRead(automaton.owner),
        audience: audienceRead(automaton.audience),
        status,
        model,
        instructions: isString(automaton.instructions) ? automaton.instructions : null,
        replyPending: isNumber(recordOf(automaton.replyPending)?.since)
            ? { since: recordOf(automaton.replyPending)!.since as number }
            : null,
        version: automaton.version,
        createdAt: automaton.createdAt,
        updatedAt: automaton.updatedAt,
        archivedAt: isNumber(automaton.archivedAt) ? automaton.archivedAt : null,
        canShare: automaton.canShare === true,
    };
}

/** What an `automaton.*` event names, or undefined for one this window cannot read. */
export function happyAgentAutomatonEventRead(
    type: HappyAgentAutomatonEventType,
    payload: unknown,
): HappyAgentAutomatonEvent | undefined {
    const body = recordOf(payload);
    const automatonId = happyAgentAutomatonIdRead(
        type === "automaton.created" || type === "automaton.shown"
            ? recordOf(body?.automaton)?.id
            : body?.automatonId,
    );
    if (!automatonId) return undefined;
    return { automatonId };
}

/** What one change to an automaton sets; a field left out stays as it is. */
export interface HappyAgentAutomatonChanges {
    readonly name?: string;
    readonly instructions?: string;
    readonly model?: HappyAgentAutomatonModel;
}

/** How often one change is sent again after the automaton moved on under it. */
const CONFLICT_RETRIES = 3;

/** Whether what a change sets still stands on `current` as it did on `base`. */
function changesApply(
    base: HappyAgentAutomaton,
    current: HappyAgentAutomaton,
    changes: HappyAgentAutomatonChanges,
): boolean {
    return (
        (changes.name === undefined || current.name === base.name) &&
        (changes.instructions === undefined || current.instructions === base.instructions) &&
        (changes.model === undefined ||
            (current.model.providerId === base.model.providerId &&
                current.model.modelId === base.model.modelId &&
                current.model.effort === base.model.effort &&
                current.model.serviceTier === base.model.serviceTier))
    );
}

/** The automaton routes over a connection's own, already authenticated transport. */
export interface HappyAgentAutomataApi {
    /** `GET /v0/automata`: every automaton, oldest first; `null` on a server without them. */
    list(signal?: AbortSignal): Promise<readonly HappyAgentAutomaton[] | null>;
    /**
     * `GET /v0/automata/:id`: the automaton, or `null` when it is gone or
     * hidden from the reader.
     */
    read(id: HappyAgentAutomatonId, signal?: AbortSignal): Promise<HappyAgentAutomaton | null>;
    /**
     * `PATCH /v0/automata/:id` against the version it replaces; the automaton
     * as changed. Its version moves with everything about it, its own status
     * included, so a change refused as stale is sent again over the version
     * the refusal carries, unless someone changed the same field. A model the catalog refuses, or instructions over the cap,
     * is a `400` with the server's words. Empty instructions clear them. One
     * hidden from the reader is a `404` (`happyAgentAutomatonMissing`).
     */
    update(
        automaton: HappyAgentAutomaton,
        changes: HappyAgentAutomatonChanges,
        mutationId: string,
    ): Promise<HappyAgentAutomaton>;
    /**
     * `POST /v0/agents/:agentId/abort` on its root agent, which stops that
     * agent and every one under it.
     */
    stop(automaton: Pick<HappyAgentAutomaton, "agentId">, mutationId: string): Promise<void>;
}

/**
 * Whether a refusal from an automaton's route says it is not there for the
 * reader: gone, or hidden from them by its audience.
 */
export function happyAgentAutomatonMissing(error: unknown): boolean {
    return error instanceof HappyCloudRequestRefusal && error.status === 404;
}

export function happyAgentAutomataApiCreate(
    request: HappyCloudRequest,
    endpoint: string,
): HappyAgentAutomataApi {
    const automatonOf = (answer: unknown): HappyAgentAutomaton => {
        const automaton = happyAgentAutomatonRead(endpoint, recordOf(answer)?.automaton);
        if (!automaton) throw new Error("Happy Cloud answered without the automaton.");
        return automaton;
    };
    const path = (id: HappyAgentAutomatonId) => `v0/automata/${encodeURIComponent(id)}`;
    return {
        async list(signal) {
            try {
                const answer = recordOf(
                    await request("GET", "v0/automata", undefined, undefined, signal),
                );
                if (!answer || !Array.isArray(answer.automata))
                    throw new Error("Happy Cloud answered without a list of automata.");
                // One this window cannot read is left out rather than failing the list.
                return answer.automata.flatMap(
                    (entry) => happyAgentAutomatonRead(endpoint, entry) ?? [],
                );
            } catch (error) {
                if (error instanceof HappyCloudRequestRefusal && error.status === 404) return null;
                throw error;
            }
        },
        async read(id, signal) {
            try {
                return automatonOf(await request("GET", path(id), undefined, undefined, signal));
            } catch (error) {
                if (
                    error instanceof HappyCloudRequestRefusal &&
                    (error.status === 403 || error.status === 404 || error.status === 410)
                )
                    return null;
                throw error;
            }
        },
        async stop(automaton, mutationId) {
            await request("POST", `v0/agents/${encodeURIComponent(automaton.agentId)}/abort`, {
                mutationId,
            });
        },
        async update(automaton, changes, mutationId) {
            const model = changes.model;
            const body = {
                ...(changes.name === undefined ? {} : { name: changes.name }),
                ...(changes.instructions === undefined
                    ? {}
                    : { instructions: changes.instructions }),
                ...(model === undefined
                    ? {}
                    : {
                          model: {
                              providerId: model.providerId,
                              modelId: model.modelId,
                              effort: model.effort,
                              serviceTier: model.serviceTier,
                          },
                      }),
                mutationId,
            };
            let version = automaton.version;
            for (let conflicts = 0; ; conflicts += 1) {
                try {
                    return automatonOf(
                        await request("PATCH", path(automaton.id), body, { "if-match": version }),
                    );
                } catch (error) {
                    const current =
                        error instanceof HappyCloudRequestRefusal && error.status === 409
                            ? happyAgentAutomatonRead(endpoint, recordOf(error.body)?.automaton)
                            : undefined;
                    if (
                        current === undefined ||
                        conflicts >= CONFLICT_RETRIES ||
                        !changesApply(automaton, current, changes)
                    )
                        throw error;
                    version = current.version;
                }
            }
        },
    };
}
