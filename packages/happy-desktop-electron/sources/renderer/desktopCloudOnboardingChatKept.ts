import type { AppCloudOnboardingChatKept } from "happy-desktop-app";
import type { HappyCloudOnboardingChatSnapshot } from "happy-desktop-state";

const KEY = "happy.cloud.onboardingChat.kept.v1";

/** Where a connection's completed onboarding chat is kept; erased with the server's sign-in. */
export const desktopCloudOnboardingChatKeptKey = (happyAgentId: string): string =>
    `${KEY}:${happyAgentId}`;

// This run's transcripts, for a renderer whose storage is denied.
const keptThisRun = new Map<string, AppCloudOnboardingChatKept>();

/**
 * The onboarding chat a server was made in, as it stood when completed, so
 * the server's setup goes on in the same chat, after a restart too.
 */
export function desktopCloudOnboardingChatKept(
    happyAgentId: string,
): AppCloudOnboardingChatKept | undefined {
    const run = keptThisRun.get(happyAgentId);
    if (run) return run;
    try {
        const raw = localStorage.getItem(desktopCloudOnboardingChatKeptKey(happyAgentId));
        return raw ? keptRead(JSON.parse(raw)) : undefined;
    } catch {
        return undefined;
    }
}

/** Keeps a completed chat's transcript for the server it made. */
export function desktopCloudOnboardingChatKeep(
    happyAgentId: string,
    chat: HappyCloudOnboardingChatSnapshot,
): void {
    const kept: AppCloudOnboardingChatKept = {
        // An answer keeps its row's identity: keyed by what it answers, as the chat drew it.
        messages: chat.items.map((item) => ({
            id: item.role === "user" && item.replyTo !== null ? `answer-${item.replyTo}` : item.id,
            role: item.role,
            text: item.text,
        })),
        ...(chat.avatar ? { avatar: chat.avatar } : {}),
    };
    keptThisRun.set(happyAgentId, kept);
    try {
        localStorage.setItem(desktopCloudOnboardingChatKeptKey(happyAgentId), JSON.stringify(kept));
    } catch {
        // A storage-denied renderer keeps it for this run only.
    }
}

function keptRead(value: unknown): AppCloudOnboardingChatKept | undefined {
    if (typeof value !== "object" || value === null) return undefined;
    const entry = value as Record<string, unknown>;
    if (!Array.isArray(entry.messages)) return undefined;
    const messages = entry.messages.flatMap(
        (message: unknown): AppCloudOnboardingChatKept["messages"] => {
            if (typeof message !== "object" || message === null) return [];
            const { id, role, text } = message as Record<string, unknown>;
            return typeof id === "string" &&
                (role === "agent" || role === "user") &&
                typeof text === "string"
                ? [{ id, role, text }]
                : [];
        },
    );
    const avatar =
        entry.avatar === "founder" || entry.avatar === "happy" ? entry.avatar : undefined;
    return { messages, ...(avatar ? { avatar } : {}) };
}
