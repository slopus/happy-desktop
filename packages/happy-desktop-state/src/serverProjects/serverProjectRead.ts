import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { happyAgentEntityAvatarProject } from "../happyAgent/happyAgentEntityIcon.js";
import type { HappyAgentEntityIcon } from "../happyAgent/happyAgentTypes.js";

/*
 * A Happy Cloud server's own projects (`/v0/projects` on happy-cluster with its
 * `projects` feature flag), made by agents. They are unrelated to a Happy Agent
 * daemon's projects, the local folders and repositories its list groups work
 * by, which keep their own types, stores and links; every name here says
 * `ServerProject` so the two are never confused.
 */

/** The external feature flag that turns server projects on, among `GET /v0/config`'s `featureFlags`. */
export const HAPPY_AGENT_SERVER_PROJECTS_FEATURE_FLAG = "projects";

/** Whether `GET /v0/config`'s answer turns server projects on; anything else reads as off. */
export function happyAgentServerProjectsFlagRead(answer: unknown): boolean {
    const config = recordOf(recordOf(answer)?.config);
    const flags = config?.featureFlags;
    return Array.isArray(flags) && flags.includes(HAPPY_AGENT_SERVER_PROJECTS_FEATURE_FLAG);
}

/** One project on a Happy Cloud server, as its sidebar row and its page draw it. */
export interface HappyAgentServerProject {
    readonly id: string;
    readonly name: string;
    /** Its picture's address, and which icon it is when it is one; null without one. */
    readonly avatar: {
        readonly url: string;
        readonly thumbhash: string;
        readonly icon?: HappyAgentEntityIcon;
    } | null;
    /** The member who owns it: the person the agent that made it acts for. */
    readonly ownerUserId: string;
    /** The agent that made it, when one did. */
    readonly creatorAgentId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly version: number;
}

const project = Type.Object({
    id: Type.String({ minLength: 1, maxLength: 64, pattern: "^[a-z0-9]+$" }),
    name: Type.String(),
    avatar: Type.Optional(Type.Unknown()),
    ownerUserId: Type.String({ minLength: 1 }),
    creatorAgentId: Type.Optional(Type.Union([Type.String(), Type.Null()])),
    createdAt: Type.Integer(),
    updatedAt: Type.Integer(),
    version: Type.Integer({ minimum: 0 }),
});
const page = Type.Object({ projects: Type.Array(project) });
const detail = Type.Object({ project });

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

/** Whether a string can be a server project's ID, so it can be put in a path. */
export function happyAgentServerProjectIdValid(value: string): boolean {
    return /^[a-z0-9]{1,64}$/u.test(value);
}

export function serverProjectPath(id: string): string {
    return `v0/projects/${encodeURIComponent(id)}`;
}

function projectRead(endpoint: string, value: Static<typeof project>): HappyAgentServerProject {
    return {
        id: value.id,
        name: value.name,
        avatar: happyAgentEntityAvatarProject(
            endpoint,
            `/${serverProjectPath(value.id)}/avatar`,
            value.avatar,
        ),
        ownerUserId: value.ownerUserId,
        creatorAgentId: value.creatorAgentId ?? null,
        createdAt: value.createdAt,
        updatedAt: value.updatedAt,
        version: value.version,
    };
}

/** `GET /v0/projects`'s answer, newest first as the server lists them; undefined when it is not one. */
export function serverProjectsPageRead(
    endpoint: string,
    answer: unknown,
): readonly HappyAgentServerProject[] | undefined {
    if (!Value.Check(page, answer)) return undefined;
    return answer.projects.map((item) => projectRead(endpoint, item));
}

/** `PATCH /v0/projects/:id`'s answer; undefined when it is not that project. */
export function serverProjectDetailRead(
    endpoint: string,
    answer: unknown,
    id: string,
): HappyAgentServerProject | undefined {
    if (!Value.Check(detail, answer) || answer.project.id !== id) return undefined;
    return projectRead(endpoint, answer.project);
}
