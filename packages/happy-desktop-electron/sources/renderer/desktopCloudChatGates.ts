import type { HappyAgentOnboardingGate, HappyAgentOnboardingStore } from "happy-desktop-state";

/** The window's servers, as far as finding one's setup needs them. */
export interface DesktopCloudChatGatesDirectory {
    get(): {
        readonly happyAgents: readonly {
            readonly remoteId?: string;
            readonly setup?: {
                readonly onboarding: Pick<HappyAgentOnboardingStore, "get" | "subscribe">;
            };
        }[];
    };
    subscribe(listener: () => void): () => void;
}

/**
 * Follows the setup gates of the server `connectionId` for its onboarding
 * chat: `changed` is told each time one of them turns done or skipped, here
 * or on another device, as the server's own onboarding store learns it live.
 * It is the signal a step's card shows its done state from. Once per change:
 * how the gates stand when they are first seen is not one, and a server that
 * is not in the window, or not connected yet, is waited for. Answers how to
 * stop.
 */
export function desktopCloudChatGatesFollow(
    directory: DesktopCloudChatGatesDirectory,
    connectionId: string,
    changed: () => void,
): () => void {
    // Each gate's status as last seen, kept across a server that reconnects.
    const statuses = new Map<string, HappyAgentOnboardingGate["status"]>();
    let watched: Pick<HappyAgentOnboardingStore, "get" | "subscribe"> | undefined;
    let unwatch: (() => void) | undefined;
    const read = (): void => {
        const gates = watched?.get().flow?.gates;
        if (!gates) return;
        let finished = false;
        for (const gate of gates) {
            const was = statuses.get(gate.id);
            statuses.set(gate.id, gate.status);
            if (was !== undefined && was !== gate.status)
                finished ||= gate.status === "done" || gate.status === "skipped";
        }
        if (finished) changed();
    };
    const check = (): void => {
        const onboarding = directory
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === connectionId)
            ?.setup?.onboarding;
        if (onboarding === watched) return;
        unwatch?.();
        watched = onboarding;
        unwatch = onboarding?.subscribe(read);
        read();
    };
    const unsubscribe = directory.subscribe(check);
    check();
    return () => {
        unsubscribe();
        unwatch?.();
    };
}
