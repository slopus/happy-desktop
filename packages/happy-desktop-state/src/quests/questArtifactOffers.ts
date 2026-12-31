import {
    taskArtifactsNone,
    type TaskArtifactAccess,
    type TaskArtifactVerdicts,
} from "../taskContent/taskArtifactAccess.js";

/**
 * Those of the tasks offered to be linked that are not the reader's to read
 * any more, or that nobody can say about, by their agents. A list that offers them leaves these out. No news
 * tells of a task that no quest names, so they are asked about while the list
 * is open.
 */
export interface QuestArtifactOffers {
    get(): ReadonlySet<string>;
    subscribe(listener: () => void): () => void;
    [Symbol.dispose](): void;
}

const NONE: ReadonlySet<string> = new Set();

export function questArtifactOffersCreate(deps: {
    readonly taskArtifacts: TaskArtifactAccess;
    readonly offered: () => Iterable<string>;
}): QuestArtifactOffers {
    const listeners = new Set<() => void>();
    let gone = NONE;
    const judged = (verdicts: TaskArtifactVerdicts): void => {
        const next = new Set(gone);
        for (const [id, title] of verdicts)
            if (title === null) next.add(id);
            else next.delete(id);
        if (next.size === gone.size && [...next].every((id) => gone.has(id))) return;
        gone = next;
        for (const listener of listeners) listener();
    };
    const stop = deps.taskArtifacts.hold({
        loose: () => (listeners.size > 0 ? deps.offered() : []),
        judged,
        withheld: (agentIds) => judged(taskArtifactsNone(agentIds)),
    });
    return {
        get: () => gone,
        subscribe(listener) {
            const own = (): void => listener();
            listeners.add(own);
            deps.taskArtifacts.changed();
            return () => listeners.delete(own);
        },
        [Symbol.dispose]() {
            stop();
            listeners.clear();
        },
    };
}
