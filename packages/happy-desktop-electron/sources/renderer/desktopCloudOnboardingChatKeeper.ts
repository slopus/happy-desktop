import type {
    HappyCloudOnboardingChatContent,
    HappyCloudOnboardingChatPending,
    HappyCloudOnboardingChatPendingKeeper,
} from "happy-desktop-state";

const KEY = "happy.cloud.onboardingChat.pending";

/**
 * The onboarding chat's answer on its way, by server ID, kept in this
 * window's storage so a restart sends it again when the chat reopens. At most
 * one per server; what can't be read is forgotten.
 */
export function desktopCloudOnboardingChatKeeperCreate(
    storage: Storage,
): HappyCloudOnboardingChatPendingKeeper {
    const read = (): Record<string, HappyCloudOnboardingChatPending> => {
        try {
            const value: unknown = JSON.parse(storage.getItem(KEY) ?? "{}");
            if (typeof value !== "object" || value === null) return {};
            const kept: Record<string, HappyCloudOnboardingChatPending> = {};
            for (const [serverId, entry] of Object.entries(value as Record<string, unknown>)) {
                const pending = pendingRead(entry);
                if (pending) kept[serverId] = pending;
            }
            return kept;
        } catch {
            return {};
        }
    };
    return {
        get: (serverId) => read()[serverId],
        set(serverId, pending) {
            const { [serverId]: _previous, ...rest } = read();
            const next = pending ? { ...rest, [serverId]: pending } : rest;
            try {
                if (Object.keys(next).length === 0) storage.removeItem(KEY);
                else storage.setItem(KEY, JSON.stringify(next));
            } catch {
                // Storage full or gone: the answer still goes while the window lives.
            }
        },
    };
}

function pendingRead(value: unknown): HappyCloudOnboardingChatPending | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const entry = value as Record<string, unknown>;
    const content = entry.content as Record<string, unknown> | undefined;
    if (typeof entry.replyTo !== "string" || typeof entry.text !== "string") return undefined;
    let read: HappyCloudOnboardingChatContent | undefined;
    if (typeof content?.text === "string") read = { text: content.text };
    else if (typeof content?.optionId === "string") read = { optionId: content.optionId };
    else if (
        Array.isArray(content?.optionIds) &&
        content.optionIds.length > 0 &&
        content.optionIds.every((id) => typeof id === "string")
    )
        read = { optionIds: content.optionIds as string[] };
    return read ? { replyTo: entry.replyTo, content: read, text: entry.text } : undefined;
}
