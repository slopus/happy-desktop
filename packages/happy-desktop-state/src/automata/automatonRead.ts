import type { MessageMode } from "@slopus/happy-agent-client";
import type {
    HappyAgentActivityOutcome,
    HappyAgentActivityState,
    HappyAgentActivityStatus,
} from "../activities/activityTypes.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";
import { happyAgentImageUrl } from "../utils/happyAgentImageUrl.js";
import type {
    HappyAgentAutomaton,
    HappyAgentAutomatonId,
    HappyAgentAutomatonMessage,
    HappyAgentAutomatonMessageAuthor,
    HappyAgentAutomatonMessageId,
    HappyAgentAutomatonStatus,
} from "./automatonTypes.js";

/*
 * Automata (happy-cluster, API.md "Automata"). The published
 * `@slopus/happy-agent-client` names neither the routes nor the
 * `automaton.*` events yet, so this file is the one place their wire shape
 * is read. Everything past it is the typed `HappyAgentAutomaton`.
 *
 * An automaton's root agent never streams its transcript to this window, and
 * `GET /v0/agents/{its agent}/messages` is refused: nothing here reads it.
 */

/** The SSE events about automata. Each is a hint: what it names is read again. */
export const HAPPY_AGENT_AUTOMATON_EVENTS = [
    "automaton.created",
    "automaton.updated",
    "automaton.archived",
    "automaton.unarchived",
    "automaton.status",
    "automaton.message",
] as const;

export type HappyAgentAutomatonEventType = (typeof HAPPY_AGENT_AUTOMATON_EVENTS)[number];

/** What an `automaton.*` event names, before what it names is read again. */
export type HappyAgentAutomatonEvent =
    | { readonly kind: "changed"; readonly automatonId: HappyAgentAutomatonId }
    | { readonly kind: "message"; readonly automatonId: HappyAgentAutomatonId };

/** One page of an automaton's visible messages, oldest first. */
export interface HappyAgentAutomatonMessagePage {
    readonly messages: readonly HappyAgentAutomatonMessage[];
    /** The cursor of the page before this one; `null` at the first message. */
    readonly before: string | null;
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

function messageIdRead(value: unknown): HappyAgentAutomatonMessageId | undefined {
    return isString(value) && CUID2.test(value)
        ? (value as HappyAgentAutomatonMessageId)
        : undefined;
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
function userIdRead(value: unknown): string | null {
    if (isString(value)) return value;
    const id = recordOf(value)?.id;
    return isString(id) ? id : null;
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
    if (
        !automaton ||
        !id ||
        !agent ||
        !status ||
        !isString(automaton.name) ||
        !isString(automaton.username) ||
        !isString(automaton.agentId) ||
        !isString(automaton.version) ||
        !isNumber(automaton.createdAt) ||
        !isNumber(automaton.updatedAt)
    )
        return undefined;
    const thumbhash = recordOf(automaton.avatar)?.thumbhash;
    return {
        id,
        name: automaton.name,
        username: automaton.username,
        avatar: isString(thumbhash)
            ? {
                  url: happyAgentImageUrl(
                      endpoint,
                      `/v0/automata/${encodeURIComponent(id)}/avatar`,
                      thumbhash,
                  ),
                  thumbhash,
              }
            : null,
        agentId: automaton.agentId,
        subtaskIds: subtaskIdsRead(agent),
        createdByUserId: userIdRead(automaton.createdByUser),
        status,
        version: automaton.version,
        createdAt: automaton.createdAt,
        updatedAt: automaton.updatedAt,
        archivedAt: isNumber(automaton.archivedAt) ? automaton.archivedAt : null,
    };
}

function authorRead(
    message: Record<string, unknown>,
): HappyAgentAutomatonMessageAuthor | undefined {
    if (message.author === "person")
        return { kind: "person", userId: stringOrNull(message.userId) };
    if (message.author === "automaton")
        return { kind: "automaton", agentId: stringOrNull(message.agentId) };
    return undefined;
}

/** A visible message, or undefined when the value is not one. */
export function happyAgentAutomatonMessageRead(
    value: unknown,
): HappyAgentAutomatonMessage | undefined {
    const message = recordOf(value);
    const id = messageIdRead(message?.id);
    const automatonId = happyAgentAutomatonIdRead(message?.automatonId);
    const author = message ? authorRead(message) : undefined;
    if (!message || !id || !automatonId || !author) return undefined;
    if (!isString(message.text) || !isNumber(message.createdAt)) return undefined;
    return { id, automatonId, author, text: message.text, createdAt: message.createdAt };
}

/** What an `automaton.*` event names, or undefined for one this window cannot read. */
export function happyAgentAutomatonEventRead(
    type: HappyAgentAutomatonEventType,
    payload: unknown,
): HappyAgentAutomatonEvent | undefined {
    const body = recordOf(payload);
    const automatonId = happyAgentAutomatonIdRead(
        type === "automaton.created" ? recordOf(body?.automaton)?.id : body?.automatonId,
    );
    if (!automatonId) return undefined;
    return type === "automaton.message"
        ? { kind: "message", automatonId }
        : { kind: "changed", automatonId };
}

/** The automaton routes over a connection's own, already authenticated transport. */
export interface HappyAgentAutomataApi {
    /** `GET /v0/automata`: every automaton, oldest first; `null` on a server without them. */
    list(signal?: AbortSignal): Promise<readonly HappyAgentAutomaton[] | null>;
    /** `GET /v0/automata/:id`: the automaton, or `null` when it is gone or not the reader's. */
    read(id: HappyAgentAutomatonId, signal?: AbortSignal): Promise<HappyAgentAutomaton | null>;
    /** `POST /v0/automata`, idempotent on `id`. */
    create(id: HappyAgentAutomatonId, name: string): Promise<HappyAgentAutomaton>;
    /** `GET /v0/automata/:id/messages`: the newest page, or the one before `before`. */
    messages(
        id: HappyAgentAutomatonId,
        options: { readonly before?: string; readonly limit: number },
        signal?: AbortSignal,
    ): Promise<HappyAgentAutomatonMessagePage>;
    /** `POST /v0/automata/:id/messages`, idempotent on the message's `id`. */
    messageSend(
        id: HappyAgentAutomatonId,
        message: {
            readonly id: HappyAgentAutomatonMessageId;
            readonly text: string;
            readonly mode: MessageMode;
        },
    ): Promise<HappyAgentAutomatonMessage>;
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
        create: async (id, name) =>
            automatonOf(await request("POST", "v0/automata", { id, name, mutationId: id })),
        async messages(id, options, signal) {
            const params = new URLSearchParams({ limit: String(options.limit) });
            if (options.before !== undefined) params.set("before", options.before);
            const answer = recordOf(
                await request(
                    "GET",
                    `${path(id)}/messages?${params.toString()}`,
                    undefined,
                    undefined,
                    signal,
                ),
            );
            if (!answer || !Array.isArray(answer.messages))
                throw new Error("Happy Cloud answered without the automaton's messages.");
            return {
                messages: answer.messages.flatMap(
                    (entry) => happyAgentAutomatonMessageRead(entry) ?? [],
                ),
                before: stringOrNull(answer.before),
            };
        },
        async messageSend(id, message) {
            const answer = await request("POST", `${path(id)}/messages`, {
                id: message.id,
                text: message.text,
                mode: message.mode,
            });
            const sent = happyAgentAutomatonMessageRead(recordOf(answer)?.message);
            if (!sent) throw new Error("Happy Cloud answered without the message.");
            return sent;
        },
    };
}
