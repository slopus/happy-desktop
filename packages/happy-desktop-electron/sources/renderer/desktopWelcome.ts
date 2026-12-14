import type {
    HappyAgentOnboardingStore,
    HappyCloudInviteStore,
    ServerSessionsStore,
    WelcomeDocument,
    WelcomePersistence,
    WelcomeStore,
} from "happy-desktop-state";
import { happyCloudServerNameOf } from "../shared/happyCloud";
import type { DesktopCloudConnectStore } from "./desktopCloudConnectStore";
import type { HappyAgentDirectoryStore } from "./happyAgentDirectoryStore";
import type { DesktopRuntimeStore } from "./runtimeStore";

const WELCOME_KEY = "happy.welcome.v1";

/**
 * Where this machine remembers that its owner has already been welcomed. It is
 * the window's own storage rather than anything a Happy Agent holds, because the welcome
 * is about the person in front of this app: a machine they connect to later has
 * no idea whether they have read it, and reconnecting must never introduce them
 * to Happy a second time.
 */
export function desktopWelcomePersistence(id = "local"): WelcomePersistence {
    const key = id === "local" ? WELCOME_KEY : `${WELCOME_KEY}:${id}`;
    return {
        read() {
            try {
                const value = localStorage.getItem(key);
                return value ? (JSON.parse(value) as WelcomeDocument) : undefined;
            } catch {
                return undefined;
            }
        },
        write(document) {
            try {
                localStorage.setItem(key, JSON.stringify(document));
            } catch {
                // A storage-denied renderer still lets this window past the
                // welcome; it will simply offer it again next launch.
            }
        },
    };
}

/**
 * The shell can save a sign-in before Chromium flushes the window's welcome
 * acknowledgment. Recover the single server restored at launch once it has
 * answered for this sign-in. A new choice always ends the startup check.
 */
export function desktopWelcomeCloudRestore(input: {
    readonly welcome: WelcomeStore;
    readonly sessions: Pick<ServerSessionsStore, "get" | "subscribe">;
    readonly directory: Pick<HappyAgentDirectoryStore, "get" | "subscribe">;
    readonly runtime: DesktopRuntimeStore;
    readonly connect: Pick<DesktopCloudConnectStore, "get" | "subscribe">;
    readonly invite?: Pick<HappyCloudInviteStore, "get" | "subscribe">;
    readonly open: (connectionId: string) => void;
}): () => void {
    if (input.welcome.get().welcomeAcknowledged) return () => undefined;
    const stops: (() => void)[] = [];
    let candidate: string | undefined;
    let watched: HappyAgentOnboardingStore | undefined;
    let unwatch: (() => void) | undefined;
    let stopped = false;
    const stop = (): void => {
        stopped = true;
        unwatch?.();
        unwatch = undefined;
        for (const dispose of stops.splice(0)) dispose();
    };
    const check = (): void => {
        if (stopped) return;
        if (input.welcome.get().welcomeAcknowledged || input.connect.get() || input.invite?.get())
            return stop();
        const sessions = input.sessions.get();
        if (!sessions.loaded) return;
        const restored = [...sessions.sessions.values()].filter(
            (session) =>
                session.state !== "signedOut" &&
                happyCloudServerNameOf(session.connectionId) !== undefined,
        );
        const session = restored[0];
        if (!session || restored.length !== 1 || (candidate && candidate !== session.connectionId))
            return stop();
        candidate = session.connectionId;
        const runtime = input.runtime.get();
        if (!runtime) return;
        if (runtime.phase !== "off") return stop();
        const { activeHappyAgentId, happyAgents } = input.directory.get();
        const entry = happyAgents.find((server) => server.remoteId === candidate);
        if (
            activeHappyAgentId &&
            activeHappyAgentId !== "local" &&
            activeHappyAgentId !== entry?.id
        )
            return stop();
        if (!entry || session.state !== "signedIn") return;
        if (!entry.happyCloud || entry.access || entry.signIn) return stop();
        const onboarding = entry.setup?.onboarding;
        if (watched !== onboarding) {
            unwatch?.();
            watched = onboarding;
            unwatch = onboarding?.subscribe(check);
        }
        const answer = onboarding?.get();
        if (!answer?.available || !answer.state) return;
        const handoff = answer.state.desktopHandoff;
        stop();
        // Bound answers are only exposed after a fresh bootstrap or read.
        if (
            handoff?.sessionBinding &&
            (handoff.state === "desktop" ||
                handoff.state === "paired" ||
                handoff.state === "complete")
        )
            input.open(candidate);
    };
    for (const source of [
        input.welcome,
        input.connect,
        input.invite,
        input.runtime,
        input.directory,
        input.sessions,
    ]) {
        if (source) stops.push(source.subscribe(check));
    }
    check();
    return stop;
}
