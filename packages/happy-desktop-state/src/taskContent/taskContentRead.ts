import type { HappyAgentTaskAbout } from "../happyAgent/happyAgentTypes.js";

/*
 * What a Happy Cloud task can hold besides its conversation. Such a task says
 * so in `about: { kind, id, format }`, the ID being its own agent's. Kinds are
 * an open set: a server may have ones made after this app, or content in a
 * newer format, and such a task is the plain task it is, everywhere.
 *
 * Only what every kind shares is here: which this app can show, and which the
 * server offers. What is in one, and how it is read and changed, is that
 * kind's own (`taskDocument.ts`, `taskTodoList.ts`).
 */

/** Every kind this app can show, with the content format it reads and writes. */
const FORMATS = { document: 1, todo_list: 1 } as const;
export type HappyAgentTaskContentKind = keyof typeof FORMATS;

/** What an open task holds, once it is known to be something this app can show. */
export interface HappyAgentTaskContent {
    readonly kind: HappyAgentTaskContentKind;
    /** The task's own agent, by whose ID the content is read and written. */
    readonly agentId: string;
}

function known(kind: unknown, format: unknown): HappyAgentTaskContentKind | undefined {
    if (typeof kind !== "string" || !Object.hasOwn(FORMATS, kind)) return undefined;
    return FORMATS[kind as HappyAgentTaskContentKind] === format
        ? (kind as HappyAgentTaskContentKind)
        : undefined;
}

/** What a task holds, or undefined for a plain task and for one to be shown as one. */
export function happyAgentTaskContentRead(
    about: HappyAgentTaskAbout | undefined,
): HappyAgentTaskContent | undefined {
    const kind = known(about?.kind, about?.format);
    return about === undefined || kind === undefined ? undefined : { kind, agentId: about.id };
}

/** The format content of a kind is made in here. */
export function taskContentFormat(kind: HappyAgentTaskContentKind): number {
    return FORMATS[kind];
}

/** What a task is called before anyone or anything has named it. */
export const HAPPY_AGENT_TASK_UNNAMED = "New Task";

/** The feature flag content is behind, among `GET /v0/config`'s `featureFlags`. */
export const HAPPY_AGENT_TASK_CONTENT_FEATURE_FLAG = "documents";

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/**
 * The kinds a server offers to make (`taskContentKinds`, each `{ kind, format }`),
 * in its order, of those this app can show;
 * undefined while its flag is off, when content is shown nowhere.
 */
export function happyAgentTaskContentConfigRead(
    answer: unknown,
): readonly HappyAgentTaskContentKind[] | undefined {
    const config = recordOf(recordOf(answer)?.config);
    const flags = config?.featureFlags;
    if (!Array.isArray(flags) || !flags.includes(HAPPY_AGENT_TASK_CONTENT_FEATURE_FLAG))
        return undefined;
    const offered = config?.taskContentKinds;
    if (!Array.isArray(offered)) return [];
    return [
        ...new Set(
            offered.flatMap((entry) => {
                const offer = recordOf(entry);
                const kind = known(offer?.kind, offer?.format);
                return kind === undefined ? [] : [kind];
            }),
        ),
    ];
}
