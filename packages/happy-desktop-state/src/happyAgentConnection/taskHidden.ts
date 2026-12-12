/**
 * Happy Cloud's `task.hidden`: a member made their task private, and everyone
 * else drops it. Not in the protocol package's event union, so its payload is
 * read here, at the boundary.
 */
export interface TaskHidden {
    readonly taskId: string;
    readonly agentId: string;
    readonly ownerUserId: string;
}

/** The hidden task the payload names, or undefined for one this build cannot read. */
export function taskHiddenRead(payload: unknown): TaskHidden | undefined {
    const hidden =
        typeof payload === "object" && payload !== null
            ? (payload as { readonly hidden?: unknown }).hidden
            : undefined;
    if (typeof hidden !== "object" || hidden === null) return undefined;
    const { taskId, agentId, ownerUserId } = hidden as Record<string, unknown>;
    if (
        typeof taskId !== "string" ||
        typeof agentId !== "string" ||
        typeof ownerUserId !== "string"
    )
        return undefined;
    return { taskId, agentId, ownerUserId };
}
