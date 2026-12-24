import type { KeepAwakeAgentsSource, KeepAwakeStore } from "happy-desktop-state";
import type { HappyDesktopBridge } from "../shared/desktopContract";
import {
    LOCAL_HAPPY_AGENT_ID,
    type HappyAgentDirectorySnapshot,
    type HappyAgentDirectoryStore,
} from "./happyAgentDirectoryStore";

/**
 * How long the local Happy Agent still counts as running once it stops answering:
 * as long as a restart may take to bring it back.
 */
const RUNNING_GRACE_MS = 5 * 60_000;

/**
 * What this computer's own agents are doing, for the keep-awake choice.
 *
 * The local Happy Agent counts as running while this window is connected to it,
 * and for a while after, because a restart is no time to let the computer sleep:
 * nothing asleep finishes starting again. One that stays away was stopped, and
 * the computer may sleep. A computer that only uses Happy Cloud never runs one.
 */
export function happyAgentDirectoryKeepAwakeAgents(
    directory: Pick<HappyAgentDirectoryStore, "get" | "subscribe">,
): KeepAwakeAgentsSource {
    /** When it was last connected; absent until it first is. */
    let connectedAt: number | undefined;
    const running = (): boolean => {
        const local = directory
            .get()
            .happyAgents.find((happyAgent) => happyAgent.id === LOCAL_HAPPY_AGENT_ID);
        if (local?.happyCloud === true) return false;
        if (local?.status === "connected") connectedAt = Date.now();
        return connectedAt !== undefined && Date.now() - connectedAt < RUNNING_GRACE_MS;
    };
    return {
        get: () => ({
            running: running(),
            working: happyAgentDirectoryAgentWorking(directory.get()),
        }),
        subscribe(listener) {
            // Nothing else says that it stayed away, so its absence is looked at again.
            const timer = setInterval(listener, RUNNING_GRACE_MS / 5);
            const unsubscribe = directory.subscribe(listener);
            return () => {
                clearInterval(timer);
                unsubscribe();
            };
        },
    };
}

/**
 * Whether an agent on this computer is working right now.
 *
 * Only the local Happy Agent counts. Sleep is what would interrupt it: its
 * daemon runs on this machine, and a machine asleep is a daemon stalled in the
 * middle of an inference call. A remote Happy Agent keeps its own machine busy
 * and carries on whether or not this one sleeps, so its work is not a reason to
 * hold this one up.
 *
 * It reads the same conversation summaries the sidebar draws its activity dots
 * from, so the footer control and the rows above it cannot disagree about
 * whether anything is running. Sessions in a project's worktrees are read with
 * the project's own, and a bot's conversation beside them, because a bot
 * working overnight is exactly the case the choice exists for.
 */
function happyAgentDirectoryAgentWorking(snapshot: HappyAgentDirectorySnapshot): boolean {
    const local = snapshot.happyAgents.find((happyAgent) => happyAgent.id === LOCAL_HAPPY_AGENT_ID);
    if (!local) return false;
    for (const bot of local.bots) if (bot.conversation.activity === "running") return true;
    for (const project of local.projects) {
        for (const conversation of project.conversations)
            if (conversation.activity === "running") return true;
        for (const worktree of project.worktrees)
            for (const conversation of worktree.conversations)
                if (conversation.activity === "running") return true;
    }
    return false;
}

/**
 * Keeps the shell's sleep assertion following the keep-awake store for as long
 * as the window lives, and returns the way to stop.
 *
 * The first state is reported immediately, so a window that opens with the
 * choice set to `on` holds the machine from its first frame rather than from
 * the first agent that happens to start. Only a change crosses the bridge: the
 * directory notifies constantly while an agent works and almost none of those
 * notifications change this one boolean.
 */
export function keepAwakePublish(store: KeepAwakeStore, bridge: HappyDesktopBridge): () => void {
    let published: boolean | undefined;
    const publish = () => {
        const active = store.get().active;
        if (active === published) return;
        published = active;
        bridge.keepAwakeSet(active);
    };
    const unsubscribe = store.subscribe(publish);
    publish();
    return unsubscribe;
}
