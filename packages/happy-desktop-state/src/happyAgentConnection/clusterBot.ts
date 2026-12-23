import type { Bot, RenameBotRequest } from "happy-desktop-client";

/**
 * The bot fields Happy Cloud sends beside the ones every Happy Agent sends.
 *
 * The published `happy-desktop-client` does not declare them yet, so
 * they are declared here in the same names and shapes. A Happy Agent daemon
 * sends none of them, and a bot without `kind` is listed as it always was.
 */
export interface ClusterBotFields {
    /**
     * `personal`: each member talks to the bot in a conversation of their own.
     * `shared`: the bot has one conversation, made in a member's Chief of Staff
     * conversation, that its audience shares.
     */
    readonly kind?: "personal" | "shared";
    /** Whether the caller may change the bot's name, picture, and instructions. */
    readonly editable?: boolean;
    /**
     * Whether the caller may rename the bot and change or remove its picture,
     * which may be so for a bot that is not `editable`, as the admin bot is
     * while its naming is not settled.
     */
    readonly canRename?: boolean;
    /** Whether the caller may change the bot's picture (`capabilities.entityCanEdit`). */
    readonly canEdit?: boolean;
    /** The bot's instructions, present when the caller may edit them. */
    readonly instructions?: string;
    /** The definition number the bot runs with; starts at 1. */
    readonly revision?: number;
    /**
     * When the server's agent policies took the reader's conversation with
     * this bot from them (epoch milliseconds): it is kept, history and all,
     * and takes nothing new until a policy gives the bot back. `null` or
     * absent while the reader may use the bot. Told by `bot.access.changed`.
     */
    readonly disabledAt?: number | null;
}

/** A bot as Happy Cloud sends it. */
export type ClusterBot = Bot & ClusterBotFields;

/**
 * `PATCH /v0/bots/:botId` on Happy Cloud: a bot's name, its
 * instructions, or both. The published client declares only the rename.
 */
export interface UpdateBotRequest {
    readonly mutationId?: string;
    readonly name?: string;
    readonly instructions?: string;
}

/** The Happy Cloud fields of a bot the client typed without them; a usable bot has no `disabledAt`. */
export function clusterBotFields(
    bot: Bot,
): Omit<ClusterBotFields, "disabledAt"> & { readonly disabledAt?: number } {
    const cluster: ClusterBot = bot;
    return {
        ...(cluster.kind === "personal" || cluster.kind === "shared" ? { kind: cluster.kind } : {}),
        ...(typeof cluster.editable === "boolean" ? { editable: cluster.editable } : {}),
        ...(typeof cluster.canRename === "boolean" ? { canRename: cluster.canRename } : {}),
        ...(typeof cluster.canEdit === "boolean" ? { canEdit: cluster.canEdit } : {}),
        ...(typeof cluster.instructions === "string" ? { instructions: cluster.instructions } : {}),
        ...(typeof cluster.revision === "number" ? { revision: cluster.revision } : {}),
        ...(typeof cluster.disabledAt === "number" ? { disabledAt: cluster.disabledAt } : {}),
    };
}

/**
 * `bot.access.changed`, Happy Cloud's private event telling the reader the
 * agent policies took their conversation with a bot from them, or gave it
 * back. The published client does not name it yet.
 */
export interface BotAccessChanged {
    readonly botId: string;
    /** The reader's conversation with the bot: its root agent. */
    readonly agentId: string;
    readonly disabled: boolean;
    /** When it was disabled; `null` once given back. */
    readonly disabledAt: number | null;
}

/** The event's payload as the cluster sends it; nothing for one this client cannot read. */
export function botAccessChangedRead(payload: unknown): BotAccessChanged | undefined {
    const conversation =
        typeof payload === "object" && payload !== null
            ? (payload as { readonly conversation?: unknown }).conversation
            : undefined;
    if (typeof conversation !== "object" || conversation === null) return undefined;
    const { botId, agentId, disabled, disabledAt } = conversation as Record<string, unknown>;
    if (typeof botId !== "string" || typeof agentId !== "string" || typeof disabled !== "boolean")
        return undefined;
    return {
        botId,
        agentId,
        disabled,
        disabledAt: disabled && typeof disabledAt === "number" ? disabledAt : null,
    };
}

/**
 * The update as the published client's rename method takes it. The client
 * sends the request object as the body unchanged, so `instructions` reaches
 * the server; only the declared type is narrower than the route.
 */
export function updateBotRequestOf(request: UpdateBotRequest): RenameBotRequest {
    return request as RenameBotRequest;
}
