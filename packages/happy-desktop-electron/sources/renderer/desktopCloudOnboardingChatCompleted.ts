import type { HappyCloudOnboardingChatAvatar } from "happy-desktop-state";
import { happyCloudConnectionId } from "../shared/happyCloud";

const KEY = "happy.cloud.onboardingChat.completed.v1";

/** A server's onboarding chat, completed in this window: whose face it showed. */
interface Completed {
    readonly avatar?: HappyCloudOnboardingChatAvatar;
}

/** Where a server's mark is kept, by its connection; erased with the server's sign-in. */
export const desktopCloudOnboardingChatCompletedKey = (happyAgentId: string): string =>
    `${KEY}:${happyAgentId.replace(/^connection:/u, "")}`;

// This run's marks, for a renderer whose storage is denied, and who waits on each.
const thisRun = new Map<string, Completed>();
const listeners = new Map<string, Set<() => void>>();

/** Marks a server's onboarding chat as completed in this window, and tells who waits on it. */
export function desktopCloudOnboardingChatCompletedNote(
    serverName: string,
    avatar: HappyCloudOnboardingChatAvatar | undefined,
    connectionId = happyCloudConnectionId(serverName),
): void {
    const key = desktopCloudOnboardingChatCompletedKey(connectionId);
    const completed: Completed = avatar ? { avatar } : {};
    thisRun.set(key, completed);
    try {
        localStorage.setItem(key, JSON.stringify(completed));
    } catch {
        // A storage-denied renderer keeps it for this run only.
    }
    for (const listener of listeners.get(key) ?? []) listener();
}

/**
 * Whether this server's setup was done in its onboarding chat in this window,
 * which then lands in the Chief of Staff's conversation by itself.
 */
export function desktopCloudOnboardingChatCompleted(happyAgentId: string): Completed | undefined {
    const key = desktopCloudOnboardingChatCompletedKey(happyAgentId);
    const here = thisRun.get(key);
    if (here) return here;
    try {
        const raw = localStorage.getItem(key);
        if (raw === null) return undefined;
        const avatar = (JSON.parse(raw) as { avatar?: unknown } | null)?.avatar;
        return avatar === "founder" || avatar === "happy" ? { avatar } : {};
    } catch {
        return undefined;
    }
}

/** Calls `listener` when this server's chat is completed in this window. */
export function desktopCloudOnboardingChatCompletedSubscribe(
    happyAgentId: string,
    listener: () => void,
): () => void {
    const key = desktopCloudOnboardingChatCompletedKey(happyAgentId);
    const waiting = listeners.get(key) ?? new Set();
    waiting.add(listener);
    listeners.set(key, waiting);
    return () => {
        waiting.delete(listener);
        if (waiting.size === 0 && listeners.get(key) === waiting) listeners.delete(key);
    };
}
