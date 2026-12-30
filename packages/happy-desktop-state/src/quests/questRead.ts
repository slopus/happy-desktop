import { Type, type Static } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { happyAgentEntityAvatarProject } from "../happyAgent/happyAgentEntityIcon.js";
import type { HappyAgentEntityIcon, HappyAgentTaskId } from "../happyAgent/happyAgentTypes.js";

/*
 * A Happy Cloud server's own quests (`/v0/quests` on happy-cluster with its
 * `quests` feature flag), made by agents. A quest is a task whose content is
 * `quest` (`taskContentRead.ts`), so its name, picture, chat and tab are its
 * task's; only the list of them all is read here. They are unrelated to a Happy Agent
 * daemon's projects, the local folders and repositories its list groups work
 * by, which keep their own word, types, stores and links.
 */

/** The external feature flag that turns server quests on, among `GET /v0/config`'s `featureFlags`. */
export const HAPPY_AGENT_QUESTS_FEATURE_FLAG = "quests";

/** Whether `GET /v0/config`'s answer turns server quests on; anything else reads as off. */
export function happyAgentQuestsFlagRead(answer: unknown): boolean {
    const config = recordOf(recordOf(answer)?.config);
    const flags = config?.featureFlags;
    return Array.isArray(flags) && flags.includes(HAPPY_AGENT_QUESTS_FEATURE_FLAG);
}

/** One quest on a Happy Cloud server, as the page of them all lists it. */
export interface HappyAgentQuest {
    /** Its task's own agent's ID, by which it opens. */
    readonly id: string;
    /** The task it is; absent from a server whose quests have no chat, where it opens nothing. */
    readonly taskId?: HappyAgentTaskId;
    readonly name: string;
    /** Its picture's address, and which icon it is when it is one; null without one. */
    readonly avatar: {
        readonly url: string;
        readonly thumbhash: string;
        readonly icon?: HappyAgentEntityIcon;
    } | null;
    /** The member who owns it: the person the agent that made it acts for; null when nobody does. */
    readonly ownerUserId: string | null;
    /** The agent that made it, when one did. */
    readonly creatorAgentId: string | null;
    readonly createdAt: number;
    readonly updatedAt: number;
    readonly version: number;
}

const quest = Type.Object({
    id: Type.String({ minLength: 1, maxLength: 64, pattern: "^[a-z0-9]+$" }),
    taskId: Type.Optional(Type.String({ minLength: 1 })),
    name: Type.String(),
    avatar: Type.Optional(Type.Unknown()),
    ownerUserId: Type.Optional(Type.Union([Type.String({ minLength: 1 }), Type.Null()])),
    creatorAgentId: Type.Optional(Type.Union([Type.String(), Type.Null()])),
    createdAt: Type.Integer(),
    updatedAt: Type.Integer(),
    version: Type.Integer({ minimum: 0 }),
});
const page = Type.Object({ quests: Type.Array(quest) });

function recordOf(value: unknown): Record<string, unknown> | undefined {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : undefined;
}

function questRead(endpoint: string, value: Static<typeof quest>): HappyAgentQuest {
    return {
        id: value.id,
        ...(value.taskId === undefined ? {} : { taskId: value.taskId as HappyAgentTaskId }),
        name: value.name,
        // Its picture is its task's.
        avatar:
            value.taskId === undefined
                ? null
                : happyAgentEntityAvatarProject(
                      endpoint,
                      `/v0/tasks/${encodeURIComponent(value.taskId)}/avatar`,
                      value.avatar,
                  ),
        ownerUserId: value.ownerUserId ?? null,
        creatorAgentId: value.creatorAgentId ?? null,
        createdAt: value.createdAt,
        updatedAt: value.updatedAt,
        version: value.version,
    };
}

/** `GET /v0/quests`'s answer, newest first as the server lists them; undefined when it is not one. */
export function questsPageRead(
    endpoint: string,
    answer: unknown,
): readonly HappyAgentQuest[] | undefined {
    if (!Value.Check(page, answer)) return undefined;
    return answer.quests.map((item) => questRead(endpoint, item));
}
