import type { HappyAgentOnboardingStore } from "happy-desktop-state";

/** The window's servers, as far as pairing this computer with one needs them. */
export interface DesktopCloudComputerPairDirectory {
    get(): {
        readonly happyAgents: readonly {
            readonly remoteId?: string;
            readonly setup?: {
                readonly onboarding: Pick<
                    HappyAgentOnboardingStore,
                    "get" | "subscribe" | "computer"
                >;
            };
        }[];
    };
    subscribe(listener: () => void): () => void;
}

/** How long a server signed in to from a phone is waited for before this computer is left as it is. */
const PAIR_WAIT_MS = 2 * 60_000;

/**
 * This computer was signed in to `connectionId` from a phone: on the phone
 * that is pairing a computer (the computer step, in its onboarding chat or
 * its setup), and the step turns done only once the server sees this
 * computer run work, or, on a newer server, as soon as this app signs in,
 * before anything is paired. So once the server's setup is read here, a
 * computer step still open, or done with no computer of the reader's own, is
 * answered as "Use this Mac" would, through the shell's own runner. Nothing is
 * done where the reader has a computer, where the step is skipped or absent,
 * or where the shell has no runner.
 * Once, then it lets go; answers how to stop sooner.
 */
export function desktopCloudComputerPair(
    directory: DesktopCloudComputerPairDirectory,
    connectionId: string,
): () => void {
    let watched: Pick<HappyAgentOnboardingStore, "get" | "subscribe" | "computer"> | undefined;
    let unwatch: (() => void) | undefined;
    let finished = false;
    const finish = (): void => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        unsubscribe();
        unwatch?.();
    };
    const read = (): void => {
        if (finished || !watched) return;
        const gates = watched.get().flow?.gates;
        // Not read yet: the setup's first read says.
        if (!gates) return;
        const gate = gates.find((candidate) => candidate.kind === "computer");
        const unpaired =
            gate?.status === "open" ||
            (gate?.status === "done" &&
                !gate.computers.some((computer) => computer.access === "private"));
        const thisComputer = watched.computer.thisComputer;
        if (unpaired && thisComputer) watched.computer.thisComputerUse();
        finish();
    };
    const check = (): void => {
        const onboarding = directory
            .get()
            .happyAgents.find((candidate) => candidate.remoteId === connectionId)
            ?.setup?.onboarding;
        if (finished || onboarding === watched) return;
        unwatch?.();
        watched = onboarding;
        unwatch = onboarding?.subscribe(read);
        read();
    };
    const timer = setTimeout(finish, PAIR_WAIT_MS);
    const unsubscribe = directory.subscribe(check);
    check();
    return finish;
}
