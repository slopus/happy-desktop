import type { Bot, RenameBotRequest } from "@slopus/happy-agent-client";

/**
 * Who sees a Happy Cloud bot: `private`, only the member who made it, in their
 * own conversation; `personal`, the whole team, each member in a conversation
 * of their own; `shared`, the whole team, in one conversation they all share.
 */
export type ClusterBotKind = "private" | "personal" | "shared";

/** A kind this client knows; a bot of any other is listed as a daemon's is. */
function clusterBotKindIs(kind: unknown): kind is ClusterBotKind {
    return kind === "private" || kind === "personal" || kind === "shared";
}

/**
 * The bot fields Happy Cloud sends beside the ones every Happy Agent sends.
 *
 * The published `@slopus/happy-agent-client` does not declare them yet, so
 * they are declared here in the same names and shapes. A Happy Agent daemon
 * sends none of them, and a bot without `kind` is listed as it always was.
 */
export interface ClusterBotFields {
    /** Who sees the bot and whose conversation it is; see `ClusterBotKind`. */
    readonly kind?: ClusterBotKind;
    /** Whether the caller may change the bot's name, picture, and instructions. */
    readonly editable?: boolean;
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
        ...(clusterBotKindIs(cluster.kind) ? { kind: cluster.kind } : {}),
        ...(typeof cluster.editable === "boolean" ? { editable: cluster.editable } : {}),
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
