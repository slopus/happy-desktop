import type { HappyAgentTaskAbout } from "../happyAgent/happyAgentTypes.js";
import { HAPPY_AGENT_QUESTS_FEATURE_FLAG } from "../quests/questRead.js";

/*
 * What a Happy Cloud task can hold besides its conversation. Such a task says
 * so in `about: { kind, id, format }`, the ID being its own agent's. Kinds are
 * an open set: a server may have ones made after this app, or content in a
 * newer format, and such a task is the plain task it is, everywhere.
 *
 * Only what every kind shares is here: which this app can show, and which the
 * server offers. What is in one, and how it is read and changed, is that
 * kind's own (`taskDocument.ts`, `taskTodoList.ts`, `taskArtifact.ts`). A quest has nothing in it
 * to read: it is its task, opened as a quest. Nor has a project, which is its people's agents
 * (`teamProjects/teamProject.ts`) and never a tab of the side pane.
 */

/** Every kind this app can show, with the content format it reads and writes. */
const FORMATS = { project: 1, document: 1, todo_list: 1, quest: 1, artifact: 1 } as const;
export type HappyAgentTaskContentKind = keyof typeof FORMATS;

/** The kinds only agents make, whatever the server lists. */
const AGENT_MADE = ["quest", "artifact"] as const satisfies readonly HappyAgentTaskContentKind[];

/** The kinds a person makes on a New Tab. */
export type HappyAgentTaskContentMadeKind = Exclude<
    HappyAgentTaskContentKind,
    (typeof AGENT_MADE)[number]
>;

function made(kind: HappyAgentTaskContentKind): kind is HappyAgentTaskContentMadeKind {
    return !(AGENT_MADE as readonly HappyAgentTaskContentKind[]).includes(kind);
}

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

/**
 * The feature flag each kind is behind, among `GET /v0/config`'s
 * `featureFlags`. They are independent: a server may show quests alone.
 */
const FLAGS: Readonly<Record<HappyAgentTaskContentKind, string>> = {
    project: "projects",
    document: "documents",
    todo_list: "documents",
    quest: HAPPY_AGENT_QUESTS_FEATURE_FLAG,
    artifact: "task_artifacts",
};

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** What a server's config says of the kinds this app can show. */
export interface HappyAgentTaskContentConfig {
    /** The kinds whose flag is on; a task of any other is the plain task it also is. */
    readonly shown: readonly HappyAgentTaskContentKind[];
    /** Those a person makes here, of the ones it lists (`taskContentKinds`), in its order. */
    readonly offered: readonly HappyAgentTaskContentMadeKind[];
}

/** The kinds a task can be on this server now (`taskContentKinds`), those only agents make included, in its order. */
export function taskContentKindsRead(answer: unknown): readonly HappyAgentTaskContentKind[] {
    const listed = recordOf(recordOf(answer)?.config)?.taskContentKinds;
    if (!Array.isArray(listed)) return [];
    return listed.flatMap((entry: unknown) => {
        const offer = recordOf(entry);
        const kind = known(offer?.kind, offer?.format);
        return kind === undefined ? [] : [kind];
    });
}

export function happyAgentTaskContentConfigRead(answer: unknown): HappyAgentTaskContentConfig {
    const config = recordOf(recordOf(answer)?.config);
    const flags: readonly unknown[] = Array.isArray(config?.featureFlags)
        ? config.featureFlags
        : [];
    const shown = (Object.keys(FORMATS) as HappyAgentTaskContentKind[]).filter((kind) =>
        flags.includes(FLAGS[kind]),
    );
    const offered = taskContentKindsRead(answer)
        .filter(made)
        .filter((kind) => shown.includes(kind));
    return { shown, offered: [...new Set(offered)] };
}
