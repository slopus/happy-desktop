/**
 * The keep-awake surface: whether this computer is being held out of system
 * sleep, and why.
 *
 * It exists because the choice is product state, not React state: the sidebar
 * footer's control renders one snapshot of it, and the host that actually holds
 * the machine awake follows the same snapshot. Keeping it here also keeps the
 * selection out of the application layer, which may not own React state.
 *
 * Following the state principles, the constructor opens nothing. The agents are
 * observed only while the store has a subscriber, so a backgrounded surface
 * does no work.
 */
export type KeepAwakeMode = "on" | "agent" | "off";

/**
 * What applies until the reader chooses. A computer asleep between two runs is
 * out of its phone's reach, and the message that would start the next run
 * cannot wake it, so following only the running work is not enough.
 */
export const KEEP_AWAKE_MODE_DEFAULT: KeepAwakeMode = "on";

export interface KeepAwakeSnapshot {
    /** The user's selection. */
    readonly mode: KeepAwakeMode;
    /** Whether an agent this computer runs is working right now. */
    readonly agentWorking: boolean;
    /** Whether the computer is being held awake, after resolving the mode. */
    readonly active: boolean;
}

export interface KeepAwakeStore {
    get(): KeepAwakeSnapshot;
    subscribe(listener: () => void): () => void;
    modeSelect(mode: KeepAwakeMode): void;
    [Symbol.dispose](): void;
}

export interface KeepAwakeAgents {
    /** Whether this computer runs a Happy Agent at all. */
    readonly running: boolean;
    /** Whether one of its agents is working right now. */
    readonly working: boolean;
}

/** What the modes resolve against: a live read of this computer's own agents. */
export interface KeepAwakeAgentsSource {
    get(): KeepAwakeAgents;
    subscribe(listener: () => void): () => void;
}

export interface KeepAwakeStoreOptions {
    /** Initial selection; `KEEP_AWAKE_MODE_DEFAULT` until the reader has chosen. */
    readonly mode?: KeepAwakeMode;
    /**
     * Where the modes read this computer's agents. Absent, it runs none, so
     * there is nothing to stay awake for and every mode behaves as `off`.
     */
    readonly agents?: KeepAwakeAgentsSource;
}

const NO_AGENTS: KeepAwakeAgentsSource = {
    get: () => ({ running: false, working: false }),
    subscribe: () => () => undefined,
};

function activeResolve(mode: KeepAwakeMode, agents: KeepAwakeAgents): boolean {
    return (mode === "on" && agents.running) || (mode === "agent" && agents.working);
}

/**
 * Creates a keep-awake store. The agents source is injectable so tests
 * drive it deterministically. Listeners are notified only when the resolved
 * snapshot actually changes, so an agent starting while the mode ignores it is
 * not a notification.
 */
export function keepAwakeStoreCreate(options: KeepAwakeStoreOptions = {}): KeepAwakeStore {
    return keepAwakeStoreOwnedCreate(options).store;
}

export function keepAwakeStoreOwnedCreate(options: KeepAwakeStoreOptions = {}) {
    const source = options.agents ?? NO_AGENTS;
    const listeners = new Set<() => void>();
    let mode: KeepAwakeMode = options.mode ?? KEEP_AWAKE_MODE_DEFAULT;
    const initial = source.get();
    let snapshot: KeepAwakeSnapshot = {
        mode,
        agentWorking: initial.working,
        active: activeResolve(mode, initial),
    };
    let sourceUnsubscribe: (() => void) | undefined;
    let disposed = false;

    const publish = (): void => {
        const agents = source.get();
        const agentWorking = agents.working;
        const active = activeResolve(mode, agents);
        if (
            snapshot.mode === mode &&
            snapshot.agentWorking === agentWorking &&
            snapshot.active === active
        )
            return;
        snapshot = { mode, agentWorking, active };
        for (const listener of listeners) listener();
    };

    // The agents are only worth observing while a subscriber exists. They are
    // followed in every mode rather than only in `agent`, because the control
    // shows whether an agent is working beside the selection either way.
    const sourceWatchSync = (): void => {
        const wanted = listeners.size > 0 && !disposed;
        if (wanted && sourceUnsubscribe === undefined)
            sourceUnsubscribe = source.subscribe(publish);
        else if (!wanted && sourceUnsubscribe !== undefined) {
            sourceUnsubscribe();
            sourceUnsubscribe = undefined;
        }
    };

    const store: KeepAwakeStore = {
        get: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            if (listeners.size === 1) {
                // An agent may have started or finished while nothing was listening.
                publish();
                sourceWatchSync();
            }
            return () => {
                listeners.delete(listener);
                sourceWatchSync();
            };
        },
        modeSelect(next) {
            if (mode === next) return;
            mode = next;
            publish();
        },
        [Symbol.dispose]() {
            if (disposed) return;
            disposed = true;
            listeners.clear();
            sourceWatchSync();
        },
    };
    return {
        store,
        modeReceived(next: KeepAwakeMode): void {
            if (mode === next) return;
            mode = next;
            publish();
        },
    };
}
