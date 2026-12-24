import {
    HAPPY_AGENT_ONBOARDING_LINK_WAIT_MS,
    type HappyAgentOnboardingStore,
    type HappyCloudOnboardingChatHost,
} from "happy-desktop-state";

/** The window's servers, as far as finding one's setup needs them. */
export interface DesktopCloudChatHoldDirectory {
    get(): {
        readonly happyAgents: readonly {
            readonly remoteId?: string;
            readonly setup?: {
                readonly onboarding: Pick<HappyAgentOnboardingStore, "onboardingChatRead">;
            };
        }[];
    };
    subscribe(listener: () => void): () => void;
}

export interface DesktopCloudChatHold {
    /** The chat's host, its reads held. */
    readonly host: HappyCloudOnboardingChatHost;
    /** The server cannot be told: nothing waits any more. */
    release(): void;
    /** The chat left the screen: a read still waiting is never made. */
    stop(): void;
}

/**
 * Holds the reads of an onboarding chat on the account's API until its server
 * (`connectionId`), connected behind the chat, was told that this app connects
 * its computer (`HappyAgentOnboardingStore.onboardingChatRead`): the server
 * would count the computer step done by the first of them. It waits for the
 * server to come into the window and then for its onboarding, both within that
 * one limit, and goes on as before once it is up.
 */
export function desktopCloudChatHoldCreate(
    directory: DesktopCloudChatHoldDirectory,
    connectionId: string,
    host: HappyCloudOnboardingChatHost,
): DesktopCloudChatHold {
    const released = new AbortController();
    const stopped = new AbortController();
    const ended = AbortSignal.any([released.signal, stopped.signal]);
    let until: number | undefined;
    const onboardingOf = () =>
        directory.get().happyAgents.find((candidate) => candidate.remoteId === connectionId)?.setup
            ?.onboarding;
    /** The server's onboarding once it is in the window; nothing when the wait ends first. */
    const onboardingWait = (limit: number) =>
        new Promise<ReturnType<typeof onboardingOf>>((resolve) => {
            const end = (): void => {
                clearTimeout(timer);
                unsubscribe();
                ended.removeEventListener("abort", end);
                resolve(onboardingOf());
            };
            const check = (): void => {
                if (onboardingOf()) end();
            };
            const timer = setTimeout(end, Math.max(0, limit - Date.now()));
            const unsubscribe = directory.subscribe(check);
            ended.addEventListener("abort", end);
            if (ended.aborted) end();
            else check();
        });
    const held: HappyCloudOnboardingChatHost["call"] = async (call) => {
        const limit = (until ??= Date.now() + HAPPY_AGENT_ONBOARDING_LINK_WAIT_MS);
        const onboarding = await onboardingWait(limit);
        const read = async () => {
            stopped.signal.throwIfAborted();
            return host.call(call);
        };
        if (!onboarding) return read();
        return onboarding.onboardingChatRead(
            // A server signed in to again has another onboarding, not told yet.
            () =>
                onboardingOf() === onboarding || released.signal.aborted || Date.now() >= limit
                    ? read()
                    : held(call),
            { until: limit, signal: released.signal },
        );
    };
    return {
        host: { ...host, call: (call) => (call.kind === "read" ? held(call) : host.call(call)) },
        release: () => released.abort(),
        // The server may still be told, so another chat of it waits on.
        stop: () => stopped.abort(),
    };
}
