import {
    happyCloudInterviewAvatarRead,
    happyCloudOnboardingChatItemsRead,
    type HappyCloudInterviewAvatar,
    type HappyCloudOnboardingChatItem,
} from "./happyCloudOnboardingChatApi.js";
import {
    HappyCloudRequestRefusal,
    type HappyCloudRequest,
} from "../happyAgent/happyAgentProviderCredentials.js";

export interface HappyCloudInterviewSnapshot {
    readonly avatar?: HappyCloudInterviewAvatar;
    readonly items?: readonly HappyCloudOnboardingChatItem[];
    readonly error?: string;
}

/** The completed, immutable interview. Only a creator's fresh onboarding
 * answer publishes this surface. The transcript never enters the disk cache. */
export interface HappyCloudInterview {
    /** From the creator's onboarding summary, before the transcript is opened. */
    readonly avatar: HappyCloudInterviewAvatar;
    get(): HappyCloudInterviewSnapshot;
    subscribe(listener: () => void): () => void;
}

export function happyCloudInterviewCreate(
    request: HappyCloudRequest,
    avatar: HappyCloudInterviewAvatar,
) {
    let snapshot: HappyCloudInterviewSnapshot = {};
    const listeners = new Set<() => void>();
    let reading: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const stop = () => {
        clearTimeout(retry);
        reading?.abort();
        reading = undefined;
    };
    const read = async () => {
        const active = new AbortController();
        reading = active;
        try {
            const body = await request(
                "GET",
                "v0/onboarding/interview",
                undefined,
                undefined,
                AbortSignal.any([active.signal, AbortSignal.timeout(10_000)]),
            );
            if (active.signal.aborted) return;
            const items = happyCloudOnboardingChatItemsRead(body);
            if (!items) throw new Error("Invalid interview");
            snapshot = { items, avatar: happyCloudInterviewAvatarRead(body) };
        } catch (error) {
            if (active.signal.aborted) return;
            const unavailable =
                error instanceof HappyCloudRequestRefusal && [401, 403, 404].includes(error.status);
            snapshot = {
                error: unavailable ? "This chat isn’t available." : "Reconnecting to Happy Team…",
            };
            if (!unavailable) retry = setTimeout(() => void read(), 4_000);
        }
        for (const listener of listeners) listener();
    };
    const store: HappyCloudInterview = {
        avatar,
        get: () => snapshot,
        subscribe(listener) {
            if (disposed) return () => undefined;
            listeners.add(listener);
            if (listeners.size === 1 && !snapshot.items) void read();
            return () => {
                listeners.delete(listener);
                if (!listeners.size) stop();
            };
        },
    };
    return {
        store,
        dispose() {
            disposed = true;
            stop();
            snapshot = {};
            for (const listener of listeners) listener();
            listeners.clear();
        },
    };
}
